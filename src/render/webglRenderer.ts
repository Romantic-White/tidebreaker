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
  BULLET_PIERCE,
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
  PARTICLE_GLOW,
  PARTICLE_SHARD,
  PARTICLE_SPARK,
  TETHER_TWIN,
} from '../sim/pools.ts';
import { ARENA_RADIUS, GameSimulation, InputState } from '../sim/simulation.ts';
import { PostProcessPipeline, PostProcessState } from './postProcess.ts';
import { IRenderer } from './renderer.ts';
import {
  ELEMENTAL_PALETTES,
  getThemeOpticalTriad,
  pushVfxInstances,
  pushVfxOpaqueInstances,
  VFX_EXTRA_SDF_GLSL,
  VFX_SHAPE_HEX_RING,
} from './vfxRendererExt.ts';

export type { PostProcessState } from './postProcess.ts';

/**
 * Optional zero-GC read-only view for enemy warning lasers & attack telegraphs.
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
  readonly r?: Float32Array;
  readonly g?: Float32Array;
  readonly b?: Float32Array;
}

export interface RenderExtras {
  readonly enemyTelegraphs?: RenderableTelegraphs | null;
  readonly enemyBullets?: RenderableEnemyBullets | null;
}

type SimulationWithEnemyCombat = GameSimulation & {
  enemyTelegraphs?: RenderableTelegraphs;
  enemyBullets?: RenderableEnemyBullets;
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
uniform vec4 u_bgInner;
uniform vec4 u_bgOuter;
uniform vec4 u_gridColor;
uniform vec4 u_boundaryColor;
uniform vec4 u_overdriveColor;
uniform vec3 u_waveColA;
uniform vec3 u_waveColB;
uniform vec3 u_waveColC;
uniform int u_impulseCount;
uniform vec4 u_impulses[16];      // x, y, radius, strength
uniform vec4 u_impulseColors[16]; // r, g, b, mode (<0 blackhole pull, >0 outward ripple)
uniform int u_worldRippleCount;
uniform vec4 u_worldRipplesA[6];  // wx, wy, radius, thickness
uniform vec4 u_worldRipplesB[6];  // r, g, b, strengthFade

void main() {
  vec2 rawWorldPos = u_camPos + vec2(v_ndc.x * u_viewHalf.x, -v_ndc.y * u_viewHalf.y);
  float screenR = length(v_ndc * vec2(1.0, u_viewHalf.y / max(u_viewHalf.x, 1.0)));
  vec3 col = mix(u_bgInner.rgb, u_bgOuter.rgb, clamp(screenR * 1.15, 0.0, 1.0));

  // Interactive Geometry-Wars Reactive Space-Time Lattice (bends & glows ONLY around REAL gameplay shockwaves/skills!)
  vec2 warpOffset = vec2(0.0);
  vec3 impulseCaustic = vec3(0.0);
  float impulseLineBoost = 0.0;
  float warpGain = u_vfxIntensity;
  float clarityScale = u_threatClarity > 0.5 ? 0.68 : 1.0;
  float opticalGain = u_vfxBrightness * (0.35 + 0.65 * u_vfxOpacity) * clarityScale;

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
      // Singularity Black Hole: pulls space-time lattice lines INWARD toward event horizon!
      float pullT = exp(-dist / (rad * 0.65));
      float disp = min(22.0, imp.w * 26.0 * pullT * warpGain);
      warpOffset += dir * disp;
      float rim = exp(-abs(dist - rad * 0.28) * 0.032) * imp.w;
      impulseCaustic += ic.rgb * (pullT * 0.62 + rim * 1.55) * warpGain * opticalGain;
      impulseLineBoost += (pullT * 0.95 + rim * 1.5) * warpGain;
    } else {
      // Shockwave / Frost / Chrono / Explosion: sharp outward elastic ripple ring in the skill's own elemental color!
      float band = abs(dist - rad);
      float bandWidth = max(26.0, rad * 0.24);
      float wave = exp(-(band * band) / (bandWidth * bandWidth)) * imp.w;
      float disp = min(20.0, wave * 18.0 * warpGain);
      warpOffset -= dir * disp;
      vec3 waveCol = mix(ic.rgb, vec3(1.0, 0.985, 0.95), wave * 0.28);
      impulseCaustic += waveCol * wave * 1.35 * warpGain * opticalGain;
      impulseLineBoost += wave * 1.8 * warpGain;
    }
  }

  // Functional World-Space Space-Time Ripples: physically bend & ignite battlefield lattice lines in each ripple's elemental RGB!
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
      float crispRidge = exp(-pow(diff / (thick * 0.28), 2.0));
      float echoRidge = exp(-pow((diff + thick * 0.62) / (thick * 0.24), 2.0)) * 0.48;
      vec3 hotCrest = mix(crestCol, vec3(1.0, 0.985, 0.95), crispRidge * 0.45);
      rippleGridCaustic += (hotCrest * crispRidge * 1.48 + crestCol * echoRidge) * strengthFade * warpGain * opticalGain;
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

  // Clean theme-governed space-time lattice + theme signature pattern (ZERO purely decorative ambient waves!)
  vec2 latticeCell = abs(fract(worldPos / 110.0 + 0.5) - 0.5) * 110.0;
  float latticeLine = smoothstep(2.1, 0.32, min(latticeCell.x, latticeCell.y));
  float latticeNode = smoothstep(4.6, 0.8, length(latticeCell));

  float patternMask = 0.0;
  if (u_styleMode < 0.5) {
    // 01 BLOOM: Luminous dot matrix + reactive lattice
    vec2 cell = fract(worldPos / 90.0) - 0.5;
    float dotMask = smoothstep(0.088, 0.02, length(cell));
    patternMask = dotMask * 0.76 + latticeLine * 0.32;
  } else if (u_styleMode < 1.5) {
    // 02 CORONA: Solar corona arcs + radial rays + reactive lattice
    float ang = atan(worldPos.y, worldPos.x);
    float rays = pow(max(0.0001, abs(sin(ang * 12.0 + u_time * 0.12))), 14.0) * 0.32;
    float rings = smoothstep(0.96, 1.0, cos(distOrigin * 0.022));
    patternMask = rays + rings * 0.65 + latticeLine * 0.35;
  } else if (u_styleMode < 2.5) {
    // 03 UMBRA: Golden eclipse concentric rings + fine meridian axes + reactive lattice
    float ringDist = abs(fract(distOrigin / 260.0 + 0.5) - 0.5) * 260.0;
    float eclipseRings = smoothstep(2.6, 0.4, ringDist);
    float axisLine = smoothstep(2.2, 0.3, min(abs(worldPos.x), abs(worldPos.y))) * 0.45;
    patternMask = eclipseRings * 0.85 + axisLine + latticeLine * 0.32;
  } else {
    // 04 FIBRE: Woven geometric fibre lattice + deep sonar rings
    vec2 g = abs(fract(worldPos / 110.0 + 0.5) - 0.5) * 110.0;
    float gridLine = smoothstep(1.9, 0.3, min(g.x, g.y));
    float sonar = smoothstep(3.0, 0.4, abs(fract(distOrigin / 420.0 + 0.5) - 0.5) * 420.0);
    patternMask = gridLine * 0.58 + sonar * 0.48;
  }

  col += u_gridColor.rgb * u_gridColor.a * patternMask;
  // Energy-reactive elemental caustic flare ONLY on grid lines & nodes warped by real combat impulses/ripples!
  col += impulseCaustic * (latticeLine * 0.92 + latticeNode * 1.35 + 0.08);
  col += rippleGridCaustic * (latticeLine * 1.28 + latticeNode * 1.85 + 0.11);
  col += u_gridColor.rgb * (latticeLine * 0.32 + latticeNode * 0.52) * impulseLineBoost * 0.35;

  // Pulsing Arena Boundary Aura
  float edgeDelta = distOrigin - u_arenaRadius;
  float pulse = 0.8 + 0.2 * sin(u_time * 3.2);
  float rimGlow = exp(-abs(edgeDelta) * 0.014) * 0.72 * pulse;
  float rimCore = smoothstep(5.0, 0.6, abs(edgeDelta)) * 1.35;
  col += u_boundaryColor.rgb * (rimGlow + rimCore);

  // Darken outside the arena perimeter
  if (edgeDelta > 0.0) {
    float outside = clamp(edgeDelta / 220.0, 0.0, 0.82);
    col *= (1.0 - outside * 0.65);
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

    if (isWire) {
      // UMBRA: obsidian dark interior + razor-sharp luminous double frame + inner core pip
      float frame = smoothstep(0.75, 0.84, edge) * outerAA;
      float innerLine = smoothstep(0.56, 0.61, edge) * (1.0 - smoothstep(0.64, 0.69, edge)) * 0.45;
      float pipR = 0.22 + 0.1 * hpFrac;
      float pip = smoothstep(pipR + 0.05, pipR - 0.03, max(a.x, a.y));
      vec3 darkFill = vec3(0.03, 0.03, 0.038) + v_color.rgb * 0.08;
      vec3 brightEdge = v_color.rgb * 1.24 + vec3(0.22) * smoothstep(0.84, 0.94, edge);
      vec3 c = mix(darkFill, brightEdge, clamp(frame + innerLine + pip * 0.78, 0.0, 1.0));
      c = mix(c, vec3(1.0), flash * 0.88);
      float alpha = v_color.a * outerAA * clamp(0.68 + frame * 0.32 + pip * 0.25 + flash * 0.3, 0.0, 1.0);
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
      c = mix(c, strokeCol, stroke);
      c = mix(c, vec3(1.0), flash * 0.86);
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
    c += vec3(1.0, 0.88, 0.98) * clamp(coreDiamond * 0.72 + crossHair * 0.45, 0.0, 1.0);
    c = mix(c, vec3(1.0), flash * 0.65);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape < 2.5) {
    // 2: 3-Layer HDR Optical Plasma Beam / Piercing Laser (Incandescent White Core + Saturated Sheath + Prism Edge Rim)
    vec2 a = abs(v_uv);
    float taper = pow(max(0.0001, 1.0 - pow(max(0.0001, a.x), 2.8)), 0.55);
    float halfW = max(0.08, taper);
    float distY = a.y / halfW;
    if (distY > 1.0 || a.x > 1.0) discard;
    float outerHalo = pow(max(0.0001, 1.0 - distY), 1.4) * (1.0 - a.x * 0.14);
    float body = smoothstep(0.84, 0.26, distY) * (1.0 - a.x * 0.1);
    float core = smoothstep(0.48, 0.04, distY) * (1.0 - a.x * 0.18);
    // Razor high-contrast optical rim strictly derived from the beam's own curated color (ZERO cyan/magenta leak!)
    float edgeRim = smoothstep(0.56, 0.8, distY) * smoothstep(1.0, 0.84, distY) * (param > 0.5 ? 1.0 : 0.35);
    vec3 edgeSheen = mix(v_color.rgb * 1.35, vec3(1.0, 0.98, 0.94), v_uv.y >= 0.0 ? 0.38 : 0.16);
    vec3 c = v_color.rgb * (outerHalo * 1.3 + body * 0.72)
           + edgeSheen * (edgeRim * 0.78)
           + vec3(1.0, 0.99, 0.96) * (core * 1.72);
    float alpha = v_color.a * clamp(outerHalo * 0.9 + body * 0.5 + edgeRim * 0.35, 0.0, 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape < 3.5) {
    // 3: Crisp 2-Tone Optical Caustic Shockwave Ring (instance color + white-hot leading ridge, ZERO cheap RGB split)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float thickness = clamp(param, 0.015, 0.12);
    float innerEdge = 1.0 - thickness;
    float aa = 0.016;
    float outerBand = smoothstep(innerEdge - aa, innerEdge + aa * 0.5, r) * smoothstep(1.0, 1.0 - aa * 1.1, r);
    float hotCore = smoothstep(innerEdge + thickness * 0.25, innerEdge + thickness * 0.55, r) * smoothstep(1.0, innerEdge + thickness * 0.72, r);
    float echoPos = max(0.25, innerEdge - max(0.042, thickness * 0.72));
    float echoBand = smoothstep(echoPos - 0.014, echoPos - 0.003, r) * (1.0 - smoothstep(echoPos + 0.003, echoPos + 0.014, r)) * 0.58;
    float alpha = v_color.a * clamp(outerBand + echoBand, 0.0, 1.0);
    if (alpha < 0.01) discard;
    vec3 ringCol = v_color.rgb * (1.38 * outerBand + 0.85 * echoBand) + vec3(1.0, 0.99, 0.96) * (hotCore * 0.92);
    fragColor = vec4(ringCol, alpha);
    return;
  }

  if (shape < 4.5) {
    // 4: Crisp Directional Chevron Indicator (used for off-screen Core pointer)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float outer = (x + 0.95) * 0.44 + ay - 0.85;
    float backCap = smoothstep(-0.98, -0.92, x);
    float notchDist = ay - (-0.22 - x) * 1.12;
    float wingMask = smoothstep(-0.05, 0.05, notchDist);
    float mask = smoothstep(0.06, -0.04, outer) * wingMask * backCap;
    if (mask < 0.02) discard;
    float rim = smoothstep(-0.22, -0.02, outer) * mask;
    vec3 c = mix(v_color.rgb * 0.88, vec3(1.0), rim * 0.65 + flash * 0.8);
    fragColor = vec4(c, v_color.a * mask);
    return;
  }

  if (shape < 5.5) {
    // 5: Orbiting Plasma Blade / Diamond Crystal / Wingtip Accent
    vec2 a = abs(v_uv);
    float d = a.x * 0.72 + a.y * 1.15;
    if (d > 1.0) discard;
    float mask = smoothstep(1.0, 0.82, d);
    float core = smoothstep(0.55, 0.1, d);
    vec3 c = v_color.rgb * 1.15 + vec3(1.0) * core * 0.85;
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
      c = mix(c, vec3(1.0), flash * 0.88);
      fragColor = vec4(c, v_color.a * outerAA * clamp(0.72 + stroke * 0.28 + chev * 0.22, 0.0, 1.0));
    } else {
      vec3 fillCol = v_color.rgb * (0.2 + 0.12 * (1.0 - hpFrac)) + vec3(0.015, 0.02, 0.03);
      vec3 strokeCol = v_color.rgb * 1.2 + vec3(0.28) * rimHot;
      vec3 chevCol = mix(v_color.rgb * 1.25, vec3(1.0), 0.45);
      vec3 c = mix(fillCol, chevCol, clamp(chev * 0.92 + spine * 0.55, 0.0, 1.0));
      c = mix(c, strokeCol, stroke);
      c = mix(c, vec3(1.0), flash * 0.86);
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
      c = mix(c, vec3(1.0), flash * 0.88);
      fragColor = vec4(c, v_color.a * outerAA * clamp(0.72 + structure * 0.28, 0.0, 1.0));
    } else {
      vec3 fillCol = v_color.rgb * (0.18 + 0.12 * (1.0 - hpFrac)) + vec3(0.015, 0.02, 0.032);
      vec3 armorCol = v_color.rgb * 1.18 + vec3(0.26) * rimHot;
      vec3 ringCol = mix(v_color.rgb * 1.1, vec3(1.0), 0.25) * (0.55 + 0.45 * hpFrac);
      vec3 c = fillCol;
      c = mix(c, ringCol, clamp(innerRing * 0.92 + ribLine * 0.6, 0.0, 1.0));
      c = mix(c, mix(v_color.rgb * 1.2, vec3(1.0), 0.45), centerCore * 0.95);
      c = mix(c, armorCol, outerStroke);
      c = mix(c, vec3(1.0), flash * 0.86);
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
      c = mix(c, vec3(1.0), flash * 0.88 + core * 0.28);
      fragColor = vec4(c, v_color.a * outerAA * clamp(0.72 + structure * 0.28, 0.0, 1.0));
    } else {
      vec3 fillCol = v_color.rgb * (0.21 + 0.11 * (1.0 - hpFrac)) * facet + vec3(0.015, 0.02, 0.03);
      vec3 seamCol = mix(v_color.rgb * 1.25, vec3(1.0), 0.55) * seamShimmer;
      vec3 strokeCol = v_color.rgb * 1.2 + vec3(0.28) * rimHot;
      vec3 c = mix(fillCol, seamCol, clamp(seam * 0.88 + core * 0.92, 0.0, 1.0));
      c = mix(c, strokeCol, stroke);
      c = mix(c, vec3(1.0), flash * 0.86);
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
    float phase = abs(param);
    float wave = 0.5 + 0.5 * sin(u_time * 6.5 + phase * 6.283);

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
    pc = mix(pc, ringCol, outerRing);
    pc = mix(pc, vec3(1.0), flash * 0.86);
    float alpha = v_color.a * outerAA * (isWire ? clamp(0.68 + outerRing * 0.32 + midRing * 0.24 + nucleus * 0.3, 0.0, 1.0) : 1.0);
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
    // 12: Dynamic Twin Thruster Plasma Plume (nozzle at +X, tapered exhaust tail toward -X)
    float t = clamp((1.0 - v_uv.x) * 0.5, 0.0, 1.0);
    float flicker = 0.84 + 0.16 * sin(u_time * 42.0 + param * 11.0);
    float halfW = max(0.04, pow(max(0.0001, 1.0 - t), 0.78) * flicker);
    float dy = abs(v_uv.y) / halfW;
    if (dy > 1.0 || abs(v_uv.x) > 1.0) discard;
    float outerFlame = pow(max(0.0001, 1.0 - dy), 1.4) * (1.0 - t * 0.72);
    float hotCore = smoothstep(0.55, 0.08, dy) * smoothstep(0.75, 0.05, t);
    vec3 c = v_color.rgb * (outerFlame * 1.25) + vec3(1.0, 0.98, 0.94) * hotCore * 1.15;
    float alpha = v_color.a * clamp(outerFlame * 0.95 + hotCore * 0.45, 0.0, 1.0);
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
    // 17: Velocity-Stretched Light-Needle Spark (blazing leading tip at +X, tapered neon trail toward -X)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    // Asymmetric longitudinal taper: razor tip near +0.85, sleek vanishing needle tail to -1.0
    float headDist = max(0.0, (x - 0.62) / 0.38);
    float tailFrac = clamp((x + 1.0) / 1.62, 0.0, 1.0);
    float profile = (x > 0.62)
      ? pow(max(0.0001, 1.0 - headDist * headDist), 0.65)
      : pow(max(0.0001, tailFrac), 0.72);
    float halfW = max(0.035, profile);
    float dy = ay / halfW;
    if (dy > 1.0 || abs(x) > 1.0) discard;

    float boost = max(0.5, param);
    float outerSheath = pow(max(0.0001, 1.0 - dy), 1.65) * (0.25 + 0.75 * tailFrac);
    float hotCore = smoothstep(0.36, 0.0, dy) * smoothstep(-0.85, 0.55, x) * (1.0 - headDist * 0.45);
    float tipGlint = smoothstep(0.55, 0.0, length(vec2((x - 0.58) * 1.6, ay * 2.2)));

    vec3 c = v_color.rgb * (outerSheath * (1.55 + boost * 0.45))
           + vec3(1.0, 0.99, 0.96) * (hotCore * (1.55 + boost * 0.65) + tipGlint * 1.35);
    float alpha = v_color.a * clamp(outerSheath * 0.95 + hotCore * 0.78, 0.0, 1.0);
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
      // Active firing crimson/violet laser beam
      float sheath = pow(max(0.0001, 1.0 - ay), 1.45);
      float core = smoothstep(0.42, 0.04, ay);
      float ripple = 0.88 + 0.12 * sin(v_uv.x * 38.0 - u_time * 52.0);
      vec3 c = v_color.rgb * (sheath * 1.9 * ripple) + vec3(1.0, 0.94, 0.98) * (core * 2.35);
      float alpha = v_color.a * clamp(sheath * 0.95 + core * 0.55, 0.0, 1.0) * endFade;
      fragColor = vec4(c, alpha);
      return;
    }

    float charge = clamp(param, 0.0, 1.0);
    float pulseFreq = 16.0 + charge * 40.0;
    float warnPulse = 0.62 + 0.38 * sin(u_time * pulseFreq);
    // Corridor tightens from wide faint zone into razor-bright lock-on line right before strike
    float halfBand = mix(0.88, 0.22, charge * charge);
    float corridor = smoothstep(halfBand, halfBand * 0.25, ay) * (0.28 + 0.52 * charge);
    float railEdge = smoothstep(0.11, 0.02, abs(ay - halfBand * 0.86)) * (1.0 - charge * 0.65);
    float dash = 0.55 + 0.45 * sin(v_uv.x * 26.0 - u_time * (14.0 + charge * 26.0));
    float centerRazor = smoothstep(mix(0.16, 0.07, charge), 0.0, ay) * (0.45 + 1.35 * charge * charge);

    vec3 warnCol = mix(v_color.rgb, vec3(1.0, 0.32, 0.65), charge * 0.45);
    vec3 c = warnCol * ((corridor * dash + railEdge * 0.8) * (1.1 + charge * 0.85) * warnPulse)
           + vec3(1.0, 0.92, 0.97) * (centerRazor * (0.65 + 1.65 * charge));
    float alpha = v_color.a * clamp(corridor * 0.75 + railEdge * 0.65 + centerRazor * 0.9, 0.0, 1.0) * endFade;
    if (alpha < 0.01) discard;
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 18.5 && shape < 19.5) {
    // 19: Luminous Spinning Crimson-Orange Enemy Diamond Sniper Bolt
    vec2 a = abs(v_uv);
    float d = a.x * 0.92 + a.y * 0.92;
    if (d > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.86, d);
    float outerRim = smoothstep(0.58, 0.78, d) * outerAA;
    float innerRing = smoothstep(0.42, 0.48, d) * (1.0 - smoothstep(0.52, 0.58, d));
    float core = smoothstep(0.38, 0.06, d);
    float pulse = 0.84 + 0.16 * sin(u_time * 24.0 + param * 6.283);

    vec3 rimCol = v_color.rgb * (1.65 * pulse);
    vec3 hotInner = vec3(1.0, 0.72, 0.24) * 1.45;
    vec3 c = v_color.rgb * 0.42 + rimCol * outerRim + hotInner * innerRing + vec3(1.0, 0.96, 0.86) * (core * 1.85);
    float alpha = v_color.a * outerAA * clamp(0.62 + outerRim * 0.45 + core * 0.5, 0.0, 1.0);
    fragColor = vec4(c, alpha);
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
    // 21: Elongated Stealth Kite (+X prow, long swept tail toward -X)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    float front = (x + 0.18) * 0.85 + ay * 1.15 - 1.0;
    float rear = (-x - 0.18) * 0.52 + ay * 1.15 - 0.52;
    float d = max(front, rear);
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.06, edgeDist);
    float stroke = 1.0 - smoothstep(0.14, 0.24, edgeDist);
    float spine = smoothstep(0.06, 0.015, ay) * smoothstep(-0.78, 0.65, x);
    vec3 fillCol = v_color.rgb * 0.22 + vec3(0.02, 0.02, 0.04);
    vec3 c = mix(fillCol, v_color.rgb * 1.25 + vec3(0.28), clamp(stroke + spine * 0.72, 0.0, 1.0));
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 21.5 && shape < 22.5) {
    // 22: Armored Regular Pentagon (Aegis Shield Bastion)
    float ang = atan(v_uv.y, v_uv.x);
    float sector = 1.25663706; // 2*PI/5
    float localA = mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
    float pent = length(v_uv) * cos(localA) / 0.8;
    if (pent > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.9, pent);
    float stroke = smoothstep(0.72, 0.82, pent);
    float innerRing = smoothstep(0.42, 0.48, pent) * (1.0 - smoothstep(0.54, 0.6, pent));
    float core = smoothstep(0.26, 0.14, pent);
    vec3 fillCol = v_color.rgb * 0.2 + vec3(0.015, 0.03, 0.045);
    vec3 c = fillCol;
    c = mix(c, mix(v_color.rgb * 1.2, vec3(1.0), 0.35), clamp(innerRing * 0.88 + core * 0.9, 0.0, 1.0));
    c = mix(c, v_color.rgb * 1.28 + vec3(0.26), stroke);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 22.5 && shape < 23.5) {
    // 23: Rotating 4-Blade Spiral Cross / Turbine Shuriken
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
    float stroke = 1.0 - smoothstep(0.08, 0.14, edgeDist);
    float core = smoothstep(0.22, 0.08, r);
    vec3 fillCol = v_color.rgb * 0.25 + vec3(0.02, 0.02, 0.035);
    vec3 c = mix(fillCol, v_color.rgb * 1.28 + vec3(0.26), stroke);
    c = mix(c, vec3(1.0, 0.96, 0.88), core * 0.9);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 23.5 && shape < 24.5) {
    // 24: Armored Octagon Hive Carrier (8-sided fortress + glowing honeycomb core)
    vec2 a = abs(v_uv);
    float oct = max(max(a.x, a.y), (a.x + a.y) * 0.70710678) / 0.94;
    if (oct > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.91, oct);
    float stroke = smoothstep(0.75, 0.84, oct);
    float innerOct = smoothstep(0.46, 0.52, oct) * (1.0 - smoothstep(0.57, 0.63, oct));
    float hiveCells = smoothstep(0.18, 0.07, length(fract(v_uv * 2.4 + 0.5) - 0.5)) * smoothstep(0.55, 0.2, oct);
    vec3 fillCol = v_color.rgb * 0.2 + vec3(0.015, 0.028, 0.024);
    vec3 c = fillCol;
    c = mix(c, mix(v_color.rgb * 1.2, vec3(1.0), 0.35), clamp(innerOct * 0.85 + hiveCells * 0.85, 0.0, 1.0));
    c = mix(c, v_color.rgb * 1.24 + vec3(0.24), stroke);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 24.5 && shape < 25.5) {
    // 25: Spiked 8-Tooth Saw Star Wheel (Saw Charger & Gear Emperor Boss)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float tooth = 0.72 + 0.28 * pow(max(0.0, cos(ang * 8.0) * 0.5 + 0.5), 1.6);
    float d = r - tooth;
    if (d > 0.0) discard;
    float edgeDist = -d;
    float outerAA = smoothstep(0.0, 0.055, edgeDist);
    float stroke = 1.0 - smoothstep(0.11, 0.19, edgeDist);
    float innerRing = smoothstep(0.38, 0.44, r) * (1.0 - smoothstep(0.49, 0.55, r));
    float core = smoothstep(0.24, 0.1, r);
    vec3 fillCol = v_color.rgb * 0.22 + vec3(0.03, 0.015, 0.02);
    vec3 c = mix(fillCol, v_color.rgb * 1.28 + vec3(0.3), clamp(stroke + innerRing * 0.85, 0.0, 1.0));
    c = mix(c, vec3(1.0, 0.92, 0.72), core * 0.95);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 25.5 && shape < 26.5) {
    // 26: 3-Blade HDR Quantum Boomerang (curated blade hue + incandescent white-hot specular edge)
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
    vec3 c = v_color.rgb * (1.42 + rim * 0.78) + vec3(1.0, 0.99, 0.96) * (rim * (1.05 + sheen * 0.45) + centerHub * 1.7);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 26.5 && shape < 27.5) {
    // 27: Curated Optical Photon Wavefront (instance curated hue + incandescent white-hot crest + 8-point diamond glints)
    float r = length(v_uv);
    if (r > 1.0 || r < 0.2) discard;
    float harms = max(2.0, param);
    float crestOuter = exp(-pow((r - 0.955) / 0.028, 2.0));
    float crestCore = exp(-pow((r - 0.935) / 0.018, 2.0));
    float echoRing = exp(-pow((r - 0.79) / 0.02, 2.0)) * 0.65;
    float innerEnv = smoothstep(0.26, 0.88, r) * (1.0 - smoothstep(0.88, 0.96, r));
    float harmonic = pow(0.5 + 0.5 * sin((1.0 - r) * harms * 6.2831853 - u_time * 8.5), 3.6) * innerEnv * 0.64;
    float ang = atan(v_uv.y, v_uv.x);
    float glint = pow(max(0.0, abs(cos(ang * 4.0))), 16.0) * (crestCore * 1.15 + echoRing * 0.65);

    float alpha = v_color.a * clamp(max(crestOuter, crestCore) + echoRing * 0.8 + harmonic + glint * 0.55, 0.0, 1.0);
    if (alpha < 0.012) discard;
    vec3 c = v_color.rgb * (crestOuter * 1.55 + echoRing * 1.15 + harmonic * 1.2)
           + vec3(1.0, 0.99, 0.96) * (crestCore * 1.05 + glint * 1.65);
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
    float stroke = 1.0 - smoothstep(0.12, 0.2, edgeDist);
    float bay = smoothstep(0.3, 0.16, length(v_uv));
    vec3 fillCol = v_color.rgb * 0.22 + vec3(0.02, 0.03, 0.045);
    vec3 c = mix(fillCol, v_color.rgb * 1.28 + vec3(0.26), stroke);
    c = mix(c, vec3(1.0, 0.52, 0.85), bay * 0.9);
    c = mix(c, vec3(1.0), flash * 0.86);
    fragColor = vec4(c, v_color.a * outerAA);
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
    float stroke = smoothstep(0.76, 0.85, dodec);
    float innerRing = smoothstep(0.46, 0.52, dodec) * (1.0 - smoothstep(0.57, 0.63, dodec));
    float core = smoothstep(0.28, 0.12, dodec);
    vec3 fillCol = v_color.rgb * 0.18 + vec3(0.025, 0.02, 0.035);
    vec3 c = mix(fillCol, mix(v_color.rgb * 1.25, vec3(1.0, 0.95, 0.72), 0.45), clamp(innerRing * 0.9 + core * 0.95, 0.0, 1.0));
    c = mix(c, v_color.rgb * 1.3 + vec3(0.28), stroke);
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * outerAA);
    return;
  }

  if (shape > 29.5 && shape < 30.5) {
    // 30: 4-Point Star Pylon (Nova Beacon)
    vec2 a = abs(v_uv);
    float r = length(v_uv);
    if (r > 1.0) discard;
    float star = (pow(a.x, 0.68) + pow(a.y, 0.68));
    if (star > 1.0) discard;
    float outerAA = smoothstep(1.0, 0.88, star);
    float stroke = smoothstep(0.68, 0.82, star);
    float core = smoothstep(0.32, 0.1, r);
    vec3 fillCol = v_color.rgb * 0.24 + vec3(0.03, 0.02, 0.04);
    vec3 c = mix(fillCol, v_color.rgb * 1.32 + vec3(0.3), stroke);
    c = mix(c, vec3(1.0, 0.96, 0.72), core * (0.75 + 0.25 * param));
    c = mix(c, vec3(1.0), flash * 0.88);
    fragColor = vec4(c, v_color.a * outerAA);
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
    float stroke = 1.0 - smoothstep(0.08, 0.15, edgeDist);
    float core = smoothstep(0.32, 0.12, r);
    vec3 fillCol = v_color.rgb * 0.26 + vec3(0.04, 0.08, 0.12);
    vec3 c = mix(fillCol, vec3(0.86, 0.98, 1.0) * 1.32, clamp(stroke + core * 0.85, 0.0, 1.0));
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
    bgInner: WebGLUniformLocation | null;
    bgOuter: WebGLUniformLocation | null;
    gridColor: WebGLUniformLocation | null;
    boundaryColor: WebGLUniformLocation | null;
    overdriveColor: WebGLUniformLocation | null;
    waveColA: WebGLUniformLocation | null;
    waveColB: WebGLUniformLocation | null;
    waveColC: WebGLUniformLocation | null;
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
  private settings: VisualSettings = { ...DEFAULT_VISUAL_SETTINGS };
  private activeAlphaScale = 1.0;
  private activeRgbScale = 1.0;
  private instanceCount = 0;
  private currentTime = 0;
  private readonly pushInstBound = this.pushInstance.bind(this);

  private cssWidth = 1280;
  private cssHeight = 720;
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
      bgInner: gl.getUniformLocation(this.bgProgram, 'u_bgInner'),
      bgOuter: gl.getUniformLocation(this.bgProgram, 'u_bgOuter'),
      gridColor: gl.getUniformLocation(this.bgProgram, 'u_gridColor'),
      boundaryColor: gl.getUniformLocation(this.bgProgram, 'u_boundaryColor'),
      overdriveColor: gl.getUniformLocation(this.bgProgram, 'u_overdriveColor'),
      waveColA: gl.getUniformLocation(this.bgProgram, 'u_waveColA'),
      waveColB: gl.getUniformLocation(this.bgProgram, 'u_waveColB'),
      waveColC: gl.getUniformLocation(this.bgProgram, 'u_waveColC'),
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
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    const pxW = Math.max(1, Math.round(this.cssWidth * dpr));
    const pxH = Math.max(1, Math.round(this.cssHeight * dpr));
    this.pxWidth = pxW;
    this.pxHeight = pxH;
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.gl.viewport(0, 0, pxW, pxH);
    this.post.resize(pxW, pxH);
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
    this.settings = { ...preset };
    this.post.setVisualIntensity(level);
  }

  setVisualSettings(settings: VisualSettings): void {
    this.settings = sanitizeVisualSettings(settings);
    this.post.setVisualSettings(this.settings);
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

    // Pass 2: Alpha-blended Layered Geometric Enemies & Armored Tide Cores
    this.instanceCount = 0;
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
        // Multi-layered armored rotating Wave Boss fortress (9 distinct Boss silhouettes!)
        const bossCol = sim.activeBossDef ? sim.activeBossDef.accentRgba : co;
        const bossShape = sim.activeBossDef ? sim.activeBossDef.visualShape : 'hex_core';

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
          this.pushInstance(x, y, orbR * 2.1, 14, eang[i] * 1.4, 2.0, 0, flash, bossCol[0], bossCol[1], bossCol[2], 0.92);
          this.pushInstance(x + ox, y + oy, sz * 0.96, sz * 0.78, eang[i] * 1.4, 9.0, hpParam * wireSign, flash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x - ox, y - oy, sz * 0.96, sz * 0.78, eang[i] * 1.4 + Math.PI, 9.0, hpParam * wireSign, flash, ci[0], ci[1], ci[2], 0.98);
          this.pushInstance(x, y, sz * 0.42, sz * 0.42, -eang[i] * 2.0, 5.0, 0, flash, 1.0, 0.98, 0.92, 1.0);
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
              hpParam * wireSign,
              flash * 0.7,
              bossCol[0] * (0.7 + 0.3 * frac),
              bossCol[1],
              bossCol[2] * (0.65 + 0.35 * frac),
              0.94,
            );
          }
          // Armored serpent head crest
          this.pushInstance(x, y, sz * 1.48, sz * 1.08, eang[i], 7.0, hpParam * wireSign, flash, bossCol[0], bossCol[1], bossCol[2], 0.99);
          this.pushInstance(x, y, sz * 0.62, sz * 0.62, -eang[i] * 2.0, 5.0, 0, flash, ci[0], ci[1], ci[2], 1.0);
        } else if (bossShape === 'gear_emperor') {
          // 星轮巨锯 · 八翼旋转齿轮皇: Colossal counter-rotating 8-tooth spiked saw wheels!
          this.pushInstance(x, y, sz * 1.88, sz * 1.88, eang[i] * 1.9, SHAPE_SAW_STAR, hpParam, flash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x, y, sz * 1.24, sz * 1.24, -eang[i] * 2.6, SHAPE_SAW_STAR, hpParam, flash, ci[0], ci[1], ci[2], 0.94);
          this.pushInstance(x, y, sz * 0.66, sz * 0.66, eang[i], 8.0, hpParam, flash, 1.0, 0.85, 0.42, 0.98);
        } else if (bossShape === 'void_tesseract') {
          // 虚空超立方 · 双重嵌套方阵: Dual nested counter-rotating hypercube frames + inner core!
          this.pushInstance(x, y, sz * 1.72, sz * 1.72, eang[i] * 0.85, 0.0, -hpParam, flash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x, y, sz * 1.22, sz * 1.22, eang[i] * 0.85 + Math.PI * 0.25, 0.0, -hpParam, flash, 0.45, 0.92, 1.0, 0.95);
          this.pushInstance(x, y, sz * 0.78, sz * 0.78, -eang[i] * 1.6, 0.0, hpParam, flash, ci[0], ci[1], ci[2], 0.96);
          this.pushInstance(x, y, sz * 0.42, sz * 0.42, eang[i] * 2.4, 5.0, 0, flash, 1.0, 0.95, 1.0, 1.0);
        } else if (bossShape === 'cryo_sovereign') {
          // 霜蚀晶皇 · 六棱雪晶: Crystalline 6-point snowflake + counter-rotating frost hex core
          this.pushInstance(x, y, sz * 1.96, sz * 1.96, eang[i] * 1.1, SHAPE_SNOWFLAKE, hpParam, flash, bossCol[0], bossCol[1], bossCol[2], 0.99);
          this.pushInstance(x, y, sz * 1.12, sz * 1.12, -eang[i] * 1.7, 8.0, hpParam, flash, 0.78, 0.98, 1.0, 0.96);
          this.pushInstance(x, y, sz * 0.56, sz * 0.56, eang[i] * 2.2, SHAPE_STAR_PYLON, 1.0, flash, 1.0, 1.0, 1.0, 1.0);
        } else if (bossShape === 'photon_valkyrie') {
          // 光澜女武神 · 黄金翼矛: Radiant gold-magenta winged lance + twin swept prism wings
          const aimA = Math.atan2(sim.player.y - y, sim.player.x - x);
          const perpX = -Math.sin(aimA) * (sz * 0.58);
          const perpY = Math.cos(aimA) * (sz * 0.58);
          this.pushInstance(x + perpX, y + perpY, sz * 1.25, sz * 0.62, aimA + 0.52, 7.0, hpParam, flash, 1.0, 0.44, 0.82, 0.95);
          this.pushInstance(x - perpX, y - perpY, sz * 1.25, sz * 0.62, aimA - 0.52, 7.0, hpParam, flash, 1.0, 0.44, 0.82, 0.95);
          this.pushInstance(x, y, sz * 1.92, sz * 1.02, aimA, 7.0, hpParam, flash, bossCol[0], bossCol[1], bossCol[2], 0.99);
          this.pushInstance(x, y, sz * 0.54, sz * 0.54, -eang[i] * 2.4, 5.0, 0, flash, 1.0, 0.96, 0.82, 1.0);
        } else if (bossShape === 'omega_throne') {
          // 终焉棱镜神座 · 十二环虹光王座: Grand nested 12-edge iridescent prism throne!
          this.pushInstance(x, y, sz * 2.02, sz * 2.02, eang[i] * 0.75, SHAPE_DODECAGON, hpParam, flash, bossCol[0], bossCol[1], bossCol[2], 0.98);
          this.pushInstance(x, y, sz * 1.54, sz * 1.54, -eang[i] * 1.35, SHAPE_SNOWFLAKE, hpParam, flash, 0.36, 0.95, 1.0, 0.94);
          this.pushInstance(x, y, sz * 1.08, sz * 1.08, eang[i] * 1.9, SHAPE_STAR_PYLON, 1.0, flash, 1.0, 0.84, 0.34, 0.96);
          this.pushInstance(x, y, sz * 0.52, sz * 0.52, -eang[i] * 2.6, 5.0, 0, flash, 1.0, 0.98, 1.0, 1.0);
        } else {
          // Classic multi-layered Hex Fortress Bosses
          this.pushInstance(
            x,
            y,
            sz * 1.66,
            sz * 1.66,
            eang[i],
            8.0,
            hpParam * wireSign,
            flash,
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
            hpParam,
            flash,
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
            flash,
            ci[0],
            ci[1],
            ci[2],
            1.0,
          );
        }
        continue;
      }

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
          col[0],
          col[1],
          col[2],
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
          col[0],
          col[1],
          col[2],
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
          col[0],
          col[1],
          col[2],
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_PULSE) {
        // 脉动圆环 (Pulse Orb): dual harmonic rings + pulsing nucleus
        const col = infected ? pi : pp;
        const pFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        const phaseParam = 0.15 + emix[i] * 0.85;
        this.pushInstance(
          x,
          y,
          sz * 1.16,
          sz * 1.16,
          eang[i],
          10.0,
          infected ? phaseParam : phaseParam * wireSign,
          pFlash,
          col[0],
          col[1],
          col[2],
          col[3],
        );
        continue;
      }

      if (infected) {
        this.pushInstance(x, y, sz * 1.16, sz * 1.16, eang[i], 1.0, emix[i], flash, pi[0], pi[1], pi[2], 1.0);
        continue;
      }

      if (kind === ENEMY_SNIPER) {
        // 棱镜狙击手 (Prism Sniper): radiant violet-amber faceted crystal with rotating focus ring
        const snCol = infected ? pi : ([0.96, 0.56, 1.0, 0.98] as const);
        const snFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.44,
          sz * 0.94,
          eang[i],
          9.0,
          infected ? hpParam : hpParam * wireSign,
          snFlash,
          snCol[0],
          snCol[1],
          snCol[2],
          snCol[3],
        );
        this.pushInstance(
          x,
          y,
          sz * 1.56,
          sz * 1.56,
          -sim.simTime * 2.2 + i,
          13.0,
          0,
          snFlash,
          1.0,
          0.74,
          0.22,
          0.74,
        );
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
          ps[0],
          ps[1],
          ps[2],
          0.98,
        );
        continue;
      }

      if (kind === ENEMY_STEALTH_KITE) {
        // 7. 隐翼幽楔 (Stealth Kite): elongated semi-transparent kite that uncloaks on dash
        const cloakAlpha = Math.max(0.24, Math.min(1.0, e.actionState[i] || 0.28));
        const col = infected ? pi : ([0.58, 0.72, 1.0, cloakAlpha] as const);
        this.pushInstance(x, y, sz * 1.56, sz * 0.92, eang[i], SHAPE_KITE, hpParam, flash, col[0], col[1], col[2], cloakAlpha);
        continue;
      }

      if (kind === ENEMY_AEGIS_PENTAGON) {
        // 8. 圣盾五棱 (Aegis Pentagon): cyan-white armored pentagon projecting ally shields
        const col = infected ? pi : ([0.38, 0.95, 1.0, 0.98] as const);
        this.pushInstance(x, y, sz * 1.22, sz * 1.22, eang[i], SHAPE_PENTAGON, hpParam, flash, col[0], col[1], col[2], 0.98);
        continue;
      }

      if (kind === ENEMY_SPIRAL_CROSS) {
        // 9. 涡轮星梭 (Spiral Cross): rotating 4-blade turbine cross
        const col = infected ? pi : ([1.0, 0.62, 0.24, 0.98] as const);
        this.pushInstance(x, y, sz * 1.28, sz * 1.28, eang[i], SHAPE_SPIRAL_CROSS, hpParam, flash, col[0], col[1], col[2], 0.98);
        continue;
      }

      if (kind === ENEMY_OCTO_HIVE) {
        // 10. 裂巢八面 (Octo Hive): thick-armored octagon brood carrier
        const col = infected ? pi : ([0.3, 0.96, 0.64, 0.98] as const);
        this.pushInstance(x, y, sz * 1.2, sz * 1.2, eang[i], SHAPE_OCTAGON, hpParam, flash, col[0], col[1], col[2], 0.98);
        continue;
      }

      if (kind === ENEMY_SAW_CHARGER) {
        // 11. 锯齿爆楔 (Saw Charger): spiked star wheel
        const col = infected ? pi : ([1.0, 0.28, 0.36, 0.98] as const);
        this.pushInstance(x, y, sz * 1.28, sz * 1.28, eang[i], SHAPE_SAW_STAR, hpParam, flash, col[0], col[1], col[2], 0.98);
        continue;
      }

      if (kind === ENEMY_TWIN_ORBIT) {
        // 12. 双星连体 (Twin Orbit): paired crimson-magenta crystal diamonds
        const col = infected ? pi : ([1.0, 0.34, 0.82, 0.98] as const);
        this.pushInstance(x, y, sz * 1.32, sz * 0.96, eang[i], 9.0, hpParam * wireSign, flash, col[0], col[1], col[2], 0.98);
        continue;
      }

      if (kind === ENEMY_PRISM_MINELAYER) {
        // 14. 棱晶布雷舰 (Prism Minelayer): diamond wing carrier
        const col = infected ? pi : ([0.34, 0.94, 0.98, 0.98] as const);
        this.pushInstance(x, y, sz * 1.34, sz * 1.18, eang[i], SHAPE_MINELAYER, hpParam, flash, col[0], col[1], col[2], 0.98);
        continue;
      }

      if (kind === ENEMY_PHASE_BLINKER) {
        // 15. 相移跃迁体 (Phase Blinker): dual-ring cyan-magenta phase jumper
        const col = infected ? pi : ([0.88, 0.42, 1.0, 0.98] as const);
        this.pushInstance(x, y, sz * 1.24, sz * 1.24, eang[i], 10.0, 0.5, flash, col[0], col[1], col[2], 0.98);
        this.pushInstance(x, y, sz * 1.56, sz * 1.56, -eang[i] * 1.4, 13.0, 0, flash, 0.36, 0.96, 1.0, 0.78);
        continue;
      }

      if (kind === ENEMY_GRAV_ANCHOR) {
        // 16. 引力锚核 (Grav Anchor): 12-edge golden gravity pillar + projecting golden gravity ring
        const col = infected ? pi : ([1.0, 0.82, 0.28, 0.98] as const);
        this.pushInstance(x, y, sz * 1.28, sz * 1.28, eang[i], SHAPE_DODECAGON, hpParam, flash, col[0], col[1], col[2], 0.98);
        this.pushInstance(x, y, 540, 540, 0, 3.0, 0.016, 0, 1.0, 0.82, 0.28, 0.28);
        continue;
      }

      if (kind === ENEMY_NOVA_BEACON) {
        // 17. 超新星信标 (Nova Beacon): 4-point star pylon + charging halo ring!
        const charge = Math.max(0, Math.min(1, e.actionState[i]));
        const col = infected ? pi : ([1.0, 0.52 + charge * 0.42, 0.28, 0.98] as const);
        this.pushInstance(x, y, sz * 1.38, sz * 1.38, eang[i], SHAPE_STAR_PYLON, charge, flash, col[0], col[1], col[2], 0.98);
        if (charge > 0.04) {
          const haloDia = sz * (1.7 + charge * 1.1);
          this.pushInstance(x, y, haloDia, haloDia, -sim.simTime * 3.0, 3.0, 0.06, 0, 1.0, 0.92, 0.38, 0.35 + charge * 0.6);
        }
        continue;
      }

      const m = emix[i];
      const r = p1[0] + (p2[0] - p1[0]) * m;
      const g = p1[1] + (p2[1] - p1[1]) * m;
      const b = p1[2] + (p2[2] - p1[2]) * m;
      this.pushInstance(x, y, sz, sz, eang[i], 0.0, hpParam * wireSign, flash, r, g, b, p1[3]);
    }

    // Dark pitch-black event horizon cores for active Singularity Black Holes
    pushVfxOpaqueInstances(sim.vfx, theme, sim.simTime, this.pushInstBound);

    // Soft dark contrast cushion beneath the hero craft so it commands the screen cleanly
    this.pushInstance(
      sim.player.x,
      sim.player.y,
      82,
      82,
      0,
      6.0,
      0,
      0,
      theme.bgOuter[0],
      theme.bgOuter[1],
      theme.bgOuter[2],
      0.86,
    );

    this.flushInstances(camX, camY, invHalfW, invHalfH, false);

    // Begin Dedicated HDR Emissive FBO (feeds 4-Level Dual-Kawase Bloom + Anamorphic Streaks + Ripple Lensing)
    this.post.beginEmissivePass();
    // Apply real-time VisualSettings opacity & brightness to all additive combat VFX!
    this.activeAlphaScale = s.vfxOpacity;
    this.activeRgbScale = 0.52 + 0.48 * s.vfxBrightness;

    // Pass 3: Additive HDR Emissive Layer (Pickups, Trails, Shockwaves, Hex Shields, Bullets, Blades, Light-Needle Sparks, VFX, Enemy Lasers/Bolts, Thrusters)
    // Pickups (crisp glowing XP crystals & emerald repair orbs — restrained emissive alpha so they stay faceted)
    const pk = sim.pickups;
    const pkCol = theme.pickupColor;
    for (let i = 0; i < pk.count; i++) {
      const x = pk.x[i];
      const y = pk.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const isHeal = pk.kind[i] === 2;
      const sz = isHeal ? 19 : pk.kind[i] === 1 ? 13.5 : 9.5;
      const r = isHeal ? 0.32 : pkCol[0];
      const g = isHeal ? 1.0 : pkCol[1];
      const b = isHeal ? 0.62 : pkCol[2];
      this.pushInstance(x, y, sz, sz, sim.simTime * 2.5 + i, 5.0, 0, 0, r, g, b, isHeal ? 0.86 : 0.56);
    }

    // Heavy Enemy Crisp Hexagonal Energy Shield Borders + Aegis-Shielded Ally Halos
    for (let i = 0; i < eCount; i++) {
      const k = ekind[i];
      const isAegisBuffed = (eflags[i] & FLAG_AEGIS_SHIELDED) !== 0;
      if (k !== ENEMY_HEAVY && !isAegisBuffed) continue;
      const x = ex[i];
      const y = ey[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const sz = esize[i];
      if (k === ENEMY_HEAVY) {
        const hpRatio = Math.max(0.12, Math.min(1.0, ehp[i] / emaxHp[i]));
        const infected = (eflags[i] & FLAG_INFECTED) !== 0;
        const sc = infected ? pi : ph;
        const flash = eflash[i];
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
      } else {
        this.pushInstance(x, y, sz * 1.48, sz * 1.48, 0, 3.0, 0.08, 0, 0.45, 0.95, 1.0, 0.62);
      }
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

    // Player Ghost Trails + Tapered Glowing Thruster Plasma Ribbon + 4-Ghost Active-Hull Prism Afterimages (Dash / Overdrive)
    const hullId = sim.activeHullDef.id;
    const hullShape =
      hullId === 'auroraX'
        ? SHAPE_HULL_AURORA
        : hullId === 'heliosV'
          ? SHAPE_HULL_HELIOS
          : hullId === 'hyperOmega'
            ? SHAPE_HULL_OMEGA
            : SHAPE_HULL_PRISM;
    const craftW =
      hullId === 'hyperOmega' ? 74 : hullId === 'heliosV' ? 72 : hullId === 'auroraX' ? 68 : 64;
    const craftH =
      hullId === 'hyperOmega' ? 74 : hullId === 'heliosV' ? 68 : hullId === 'auroraX' ? 66 : 56;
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

    // Bullets (3-Layer HDR Luminous Plasma Bolts & Prismatic Piercing Beams)
    const bl = sim.bullets;
    const b1 = theme.bulletPrimary;
    const b2 = theme.bulletPierce;
    for (let i = 0; i < bl.count; i++) {
      const x = bl.x[i];
      const y = bl.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const isPierce = bl.kind[i] === BULLET_PIERCE;
      const col = isPierce ? b2 : b1;
      const hdr = isPierce ? 1.38 : 1.18;
      const fade = Math.min(1, bl.life[i] * 4);
      this.pushInstance(
        x,
        y,
        bl.length[i],
        bl.width[i] * 2.3,
        bl.angle[i],
        2.0,
        isPierce ? 1.0 : 0.0,
        0,
        col[0] * hdr,
        col[1] * hdr,
        col[2] * hdr,
        fade,
      );
    }

    // Orbiting Spinning Blades + Faint Orbit Guide Ring (Emerald-Mint #2ef2b8 + Crystal Teal)
    const blades = sim.getActiveBladePositions();
    const blCol = ELEMENTAL_PALETTES.blade.primary;
    const blSec = ELEMENTAL_PALETTES.blade.secondary;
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
        blCol[0],
        blCol[1],
        blCol[2],
        0.18,
      );
      for (let i = 0; i < blades.count; i++) {
        const a = sim.player.bladeAngle + (i / blades.count) * Math.PI * 2 + Math.PI * 0.5;
        this.pushInstance(
          blades.x[i],
          blades.y[i],
          32,
          16,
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
          40,
          40,
          0,
          6.0,
          0,
          0,
          blSec[0],
          blSec[1],
          blSec[2],
          0.32,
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
      const x = ptx[i];
      const y = pty[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const t = ptLife[i] / ptMaxLife[i];
      const shape = ptShape[i];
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
        const hdrBoost = 0.85 + Math.min(1.25, speed * 0.0022) + t * 0.45;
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

    // Hull-Specific Layer 1 (Additive): Propulsion Exhaust Plumes, Charge Coils & Levitation Tethers
    const plumeLen = 22 + speedNorm * 24 + (isDashing ? 26 : 0) + (sim.overdriveActive ? 10 : 0);
    const plumeWid = 10.0 + speedNorm * 2.5 + (isDashing ? 4.2 : 0);
    const thrustAlpha = 0.68 + speedNorm * 0.22 + (isDashing ? 0.14 : 0);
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

    // Crisp HDR Core Bloom Accent (hull-signature glowing core radiance!)
    const bloomCoreR =
      hullId === 'heliosV' ? 1.55 : hullId === 'hyperOmega' ? 1.45 : hullId === 'auroraX' ? 0.36 : 0.34;
    const bloomCoreG =
      hullId === 'heliosV' ? 1.05 : hullId === 'hyperOmega' ? 1.25 : hullId === 'auroraX' ? 1.38 : 1.42;
    const bloomCoreB =
      hullId === 'heliosV' ? 0.28 : hullId === 'hyperOmega' ? 1.65 : hullId === 'auroraX' ? 1.65 : 1.48;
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

    // Restore full unscaled clarity for Hero Craft, Enemy Threats (when threatClarity=ON), & Tactical Indicators
    this.activeAlphaScale = 1.0;
    this.activeRgbScale = 1.0;

    // Return to Scene FBO for razor-sharp Hero Craft & crisp geometric rings/indicators
    this.post.resumeScene();

    // Pass 4: Alpha-Blended 3D Faceted Metallic/Crystalline Ship Skin (razor-sharp silhouette!)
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

    this.flushInstances(camX, camY, invHalfW, invHalfH, false);

    // Pass 5: Crisp Geometric Rings & Tactical World Indicators (Build Halo, Invuln Double-Ring, Aim Ticks, Reticle & Core Pointer)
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

    // Off-screen Tide Core directional indicator chevron
    if (sim.activeCoreIndex >= 0 && sim.activeCoreIndex < eCount) {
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

    // Threat-Clarity Guardrail: render enemy warning lasers & enemy bullets at 100% crisp contrast in Pass 5!
    if (s.threatClarity) {
      this.pushEnemyCombatInstances(sim, extras, minX, maxX, minY, maxY);
    }

    this.flushInstances(camX, camY, invHalfW, invHalfH, true);

    // Final Multi-Pass Composite: 4-Level Dual-Kawase HDR Bloom + Anamorphic Streaks + 10-Slot Space-Time Ripples (Theme Triad) + ACES Tonemap
    // Pass world-space viewport extents (halfW*2, halfH*2) so ripple UV projection matches camera zoom 100%!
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
  }

  private pushEnemyCombatInstances(
    sim: GameSimulation,
    extras: RenderExtras | undefined,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
  ): void {
    const simCombat = sim as SimulationWithEnemyCombat;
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
      const tFiring = telegraphs.firing;
      const tKind = (telegraphs as { kind?: Uint8Array }).kind;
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

        const isFiring = tFiring ? tFiring[i] !== 0 : false;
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
          cg = 0.66 - 0.32 * charge;
          cb = 0.18 + 0.22 * charge;
        }

        if (isFiring) {
          this.pushInstance(mx, my, dist + 18, baseW * 2.15, ang, SHAPE_ENEMY_LASER, 2.0, 0, cr, cg, cb, 0.98);
          this.pushInstance(x1, y1, baseW * 2.4, baseW * 2.4, sim.simTime * 9 + i, 16.0, 1.2, 0, cr, cg, cb, 0.95);
          this.pushInstance(x2, y2, baseW * 2.0, baseW * 2.0, -sim.simTime * 11 + i, 16.0, 1.15, 0, 1.0, 0.72, 0.9, 0.9);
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
            this.pushInstance(x1, y1, flareSz, flareSz, sim.simTime * 8 + i, 16.0, 1.3, 0, 1.0, 0.78, 0.92, charge);
          }
        }
      }
    }

    const enemyBullets = extras?.enemyBullets ?? simCombat.enemyBullets ?? null;
    if (enemyBullets && enemyBullets.count > 0) {
      const ebCount = enemyBullets.count;
      const ebx = enemyBullets.x;
      const eby = enemyBullets.y;
      const ebvx = enemyBullets.vx;
      const ebvy = enemyBullets.vy;
      const ebAng = enemyBullets.angle;
      const ebRad = enemyBullets.radius;
      const ebSize = enemyBullets.size;
      const ebKind = (enemyBullets as { kind?: Uint8Array }).kind;
      const ebR = enemyBullets.r;
      const ebG = enemyBullets.g;
      const ebB = enemyBullets.b;

      for (let i = 0; i < ebCount; i++) {
        const x = ebx[i];
        const y = eby[i];
        if (x < minX || x > maxX || y < minY || y > maxY) continue;

        const dia = ebRad ? ebRad[i] * 2.55 : ebSize ? ebSize[i] * 1.35 : 18;
        const bKind = ebKind ? ebKind[i] : 0;
        let r = 1.0;
        let g = 0.28;
        let b = 0.1;
        if (ebR && ebG && ebB) {
          r = ebR[i];
          g = ebG[i];
          b = ebB[i];
        } else if (bKind === 0) {
          r = 1.0;
          g = 0.68;
          b = 0.18;
        } else if (bKind === 1) {
          r = 1.0;
          g = 0.22;
          b = 0.54;
        } else {
          r = 1.0;
          g = 0.84;
          b = 0.22;
        }

        if (ebvx && ebvy) {
          const vx = ebvx[i];
          const vy = ebvy[i];
          const spdSq = vx * vx + vy * vy;
          if (spdSq > 25) {
            const spd = Math.sqrt(spdSq);
            const moveAng = Math.atan2(vy, vx);
            const tailLen = Math.min(48, dia * 1.5 + spd * 0.048);
            const invSpd = 1 / spd;
            this.pushInstance(
              x - vx * invSpd * (tailLen * 0.38),
              y - vy * invSpd * (tailLen * 0.38),
              tailLen,
              dia * 0.56,
              moveAng,
              SHAPE_LIGHT_NEEDLE,
              0.95,
              0,
              r,
              g,
              b,
              0.86,
            );
          }
        }

        const spin = (ebAng ? ebAng[i] : 0) + sim.simTime * 8.5 + i * 1.17;
        this.pushInstance(x, y, dia * 1.85, dia * 1.85, 0, 6.0, 0, 0, r, g * 0.85, b, 0.45);
        this.pushInstance(x, y, dia, dia, spin, SHAPE_ENEMY_BOLT, i * 0.37, 0, r, g, b, 1.0);
      }
    }

    // Pulsing Stationary Prism Mines (from Prism Minelayer) with contracting countdown ring!
    const mines = sim.prismMines;
    for (let i = 0; i < mines.count; i++) {
      const mx = mines.x[i];
      const my = mines.y[i];
      if (mx < minX || mx > maxX || my < minY || my > maxY) continue;
      const frac = Math.max(0, Math.min(1, mines.fuse[i] / mines.maxFuse[i]));
      const rad = mines.radius[i];
      const warnPulse = 0.72 + 0.28 * Math.sin(sim.simTime * (12 + (1 - frac) * 28));
      // Outer danger ring + contracting countdown halo + spinning glowing diamond mine
      this.pushInstance(mx, my, rad * 2.1, rad * 2.1, 0, 3.0, 0.06, 0, 1.0, 0.28 + frac * 0.4, 0.56, 0.62 * warnPulse);
      this.pushInstance(mx, my, rad * (0.55 + 1.55 * frac), rad * (0.55 + 1.55 * frac), sim.simTime * 3.5, 13.0, 0, 0, 1.0, 0.86, 0.34, 0.82);
      this.pushInstance(mx, my, rad * 1.18, rad * 1.18, sim.simTime * 4.0 + i, SHAPE_ENEMY_BOLT, i * 0.25, 0, 1.0, 0.34, 0.72, 1.0);
    }
  }

  dispose(): void {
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
