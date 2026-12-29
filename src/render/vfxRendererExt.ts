import { ThemePalette } from '../config/themes.ts';
import { BOOMERANG_TRAIL_LEN, MISSILE_TRAIL_LEN, VfxSystemManager } from '../sim/vfxSystems.ts';

export interface ElementalPair {
  readonly rim: readonly [number, number, number];
  readonly primary: readonly [number, number, number];
  readonly secondary: readonly [number, number, number];
  readonly core: readonly [number, number, number];
}

/**
 * 8-Element 3-Band Artistic Color Gradients (Deep Rim -> Vibrant Body -> Luminous Tinted Core):
 * Strict color separation across every school so overlapping skills look like jewel-toned aurora,
 * NEVER washing out into flat monochrome white!
 */
export const ELEMENTAL_PALETTES = {
  // 1. 雷弧 Lightning: Deep Indigo #2a2eff -> Electric Violet-Blue #6a78ff -> Sky Cyan #a8f0ff
  lightning: {
    rim: [0.165, 0.18, 1.0] as const,
    primary: [0.416, 0.471, 1.0] as const,
    secondary: [0.659, 0.941, 1.0] as const,
    core: [0.659, 0.941, 1.0] as const,
  },
  // 2. 极寒 Frost: Deep Ice Abyss #0c68c8 -> Ice Crystal Cyan #28d8ff -> Frost Jade #a8fff8
  frost: {
    rim: [0.047, 0.408, 0.784] as const,
    primary: [0.157, 0.847, 1.0] as const,
    secondary: [0.659, 1.0, 0.973] as const,
    core: [0.659, 1.0, 0.973] as const,
  },
  // 3. 日珥/爆破 Solar/Blast: Deep Crimson #c81828 -> Blazing Flame Orange #ff5a18 -> Radiant Amber Gold #ffe066
  solar: {
    rim: [0.784, 0.094, 0.157] as const,
    primary: [1.0, 0.353, 0.094] as const,
    secondary: [1.0, 0.58, 0.16] as const,
    core: [1.0, 0.878, 0.4] as const,
  },
  // 4. 虚空/奇点 Void/Singularity: Obsidian Violet #420a78 -> Luminous Amethyst #9e2eff -> Rose-Violet #f69cff
  void: {
    rim: [0.259, 0.039, 0.471] as const,
    primary: [0.62, 0.18, 1.0] as const,
    secondary: [0.965, 0.612, 1.0] as const,
    core: [1.0, 0.78, 0.96] as const,
  },
  // 5. 传染 Contagion: Deep Orchid #6e0c78 -> Vivid Neon Magenta #ff24b8 -> Luminous Pink-Violet #ffa4eb
  contagion: {
    rim: [0.431, 0.047, 0.471] as const,
    primary: [1.0, 0.141, 0.722] as const,
    secondary: [1.0, 0.643, 0.922] as const,
    core: [1.0, 0.68, 0.94] as const,
  },
  // 6. 刃阵 Blade: Deep Obsidian Violet #420a78 -> Neon Magenta-Crimson #ff2688 -> Rose-Gold Edge #ffa8d8
  blade: {
    rim: [0.259, 0.039, 0.471] as const,
    primary: [1.0, 0.149, 0.533] as const,
    secondary: [1.0, 0.659, 0.847] as const,
    core: [1.0, 0.72, 0.86] as const,
  },
  // 7. 弹幕/蜂群 Barrage/Missile: Deep Emerald #0c9868 -> Jade Cyan-Gold #28f0a8 -> Pale Gold Core #e8ff90
  missile: {
    rim: [0.047, 0.596, 0.408] as const,
    primary: [0.157, 0.941, 0.659] as const,
    secondary: [0.91, 1.0, 0.565] as const,
    core: [0.91, 1.0, 0.565] as const,
  },
  // 8. 时停 Chrono: Deep Celestial Cobalt #2232c2 -> Astral Sky-Blue #4ab8ff -> Clock-Dial Gold #ffe47a
  chrono: {
    rim: [0.133, 0.196, 0.761] as const,
    primary: [0.29, 0.722, 1.0] as const,
    secondary: [1.0, 0.894, 0.478] as const,
    core: [1.0, 0.894, 0.478] as const,
  },
  // 9. 生存/圣盾 Aegis: Deep Temple Emerald #0c8858 -> Emerald-Amber #24e898 -> Sacred Gold Core #ffe688
  aegis: {
    rim: [0.047, 0.533, 0.345] as const,
    primary: [0.141, 0.91, 0.596] as const,
    secondary: [1.0, 0.902, 0.533] as const,
    core: [1.0, 0.902, 0.533] as const,
  },
  // 10. 光束/棱镜 Beam/Prism: Neon Indigo-Magenta Dual Rim -> Flowing Cyan-Gold Body -> Spectral Rainbow Fringe
  prism: {
    rim: [0.32, 0.24, 1.0] as const,
    primary: [0.16, 0.92, 1.0] as const,
    secondary: [1.0, 0.84, 0.34] as const,
    core: [1.0, 0.88, 0.48] as const,
  },
} as const;

export const SPECTRUM_TRIAD: OpticalTriad = {
  a: [0.16, 0.9, 1.0], // Flowing Prism Cyan
  b: [1.0, 0.82, 0.3], // Luminous Prism Gold
  c: [1.0, 0.2, 0.72], // Neon Prism Magenta
};

/**
 * Resolves a semantic ripple hue (0..1) into its authentic elemental RGB signature
 * so Space-Time Ripples display the triggering skill's real elemental color!
 */
export function resolveElementalRippleColor(hue: number): readonly [number, number, number] {
  const h = ((hue % 1) + 1) % 1;
  if (h < 0.065) return ELEMENTAL_PALETTES.solar.rim; // Deep Crimson Blast
  if (h < 0.18) return ELEMENTAL_PALETTES.solar.primary; // Blazing Solar Orange
  if (h < 0.34) return ELEMENTAL_PALETTES.aegis.primary; // Temple Emerald Aegis
  if (h < 0.48) return ELEMENTAL_PALETTES.missile.primary; // Jade Swarm Barrage
  if (h < 0.555) return ELEMENTAL_PALETTES.frost.primary; // Glacial Ice-Cyan
  if (h < 0.605) return ELEMENTAL_PALETTES.chrono.primary; // Celestial Chrono Blue
  if (h < 0.69) return ELEMENTAL_PALETTES.lightning.primary; // Electric Violet-Blue
  if (h < 0.81) return ELEMENTAL_PALETTES.void.primary; // Singularity Ultraviolet
  return ELEMENTAL_PALETTES.blade.primary; // Blade/Contagion Neon Magenta
}

export interface OpticalTriad {
  readonly a: readonly [number, number, number];
  readonly b: readonly [number, number, number];
  readonly c: readonly [number, number, number];
}

const BLOOM_TRIAD: OpticalTriad = {
  a: [1.0, 0.24, 0.54],
  b: [1.0, 0.82, 0.4],
  c: [1.0, 0.96, 0.98],
};

const CORONA_TRIAD: OpticalTriad = {
  a: [0.37, 0.94, 1.0],
  b: [1.0, 0.47, 0.25],
  c: [0.96, 0.99, 1.0],
};

const UMBRA_TRIAD: OpticalTriad = {
  a: [1.0, 0.745, 0.26],
  b: [1.0, 0.98, 0.94],
  c: [1.0, 0.415, 0.15],
};

const FIBRE_TRIAD: OpticalTriad = {
  a: [0.125, 0.89, 0.815],
  b: [0.85, 1.0, 0.28],
  c: [1.0, 0.18, 0.52],
};

// Reusable scratch output for zero-GC triad sampling inside hot render loops
const _triadSampleScratch: [number, number, number] = [0, 0, 0];

/**
 * Curated High-Fashion Duotone/Triad Optical Palettes per Theme (ZERO generic RGB rainbow!):
 * - bloom  (点阵): Hot Rose #ff3d8a + Champagne Gold #ffd166 + Pearl White
 * - corona (星冕): Electric Ice-Cyan #5ef0ff + Solar Amber #ff7840 + Pure White
 * - umbra  (日蚀): Pure Luxury Liquid Gold #ffbe42 + Stark Ivory-White #fffaf0 + Deep Ember #ff6a26
 * - fibre  (弦面): Laser Turquoise #20e3d0 + Acid-Lime White #d8ff48 + Hot Ruby Accent #ff2e84
 */
export function getThemeOpticalTriad(theme?: ThemePalette): OpticalTriad {
  switch (theme?.id) {
    case 'bloom':
      return BLOOM_TRIAD;
    case 'corona':
      return CORONA_TRIAD;
    case 'umbra':
      return UMBRA_TRIAD;
    case 'fibre':
    default:
      return FIBRE_TRIAD;
  }
}

export function sampleTriadColor(
  triad: OpticalTriad,
  phase01: number,
): readonly [number, number, number] {
  const t = ((phase01 % 1) + 1) % 1;
  if (t < 0.5) {
    const f = t * 2.0;
    _triadSampleScratch[0] = triad.a[0] + (triad.b[0] - triad.a[0]) * f;
    _triadSampleScratch[1] = triad.a[1] + (triad.b[1] - triad.a[1]) * f;
    _triadSampleScratch[2] = triad.a[2] + (triad.b[2] - triad.a[2]) * f;
    return _triadSampleScratch;
  }
  const f = (t - 0.5) * 2.0;
  _triadSampleScratch[0] = triad.b[0] + (triad.c[0] - triad.b[0]) * f;
  _triadSampleScratch[1] = triad.b[1] + (triad.c[1] - triad.b[1]) * f;
  _triadSampleScratch[2] = triad.b[2] + (triad.c[2] - triad.b[2]) * f;
  return _triadSampleScratch;
}

/**
 * Callback signature matching WebGL2Renderer.pushInstance(x, y, sx, sy, angle, shape, param, flash, r, g, b, a).
 */
export type PushInstanceFn = (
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
) => void;

// Existing WebGL2 INST_FRAG shape IDs (0..13)
const SHAPE_BEAM = 2.0;
const SHAPE_RING = 3.0;
const SHAPE_DIAMOND = 5.0;
const SHAPE_GLOW = 6.0;
const SHAPE_DART = 7.0;
const SHAPE_CRYSTAL = 9.0;
const SHAPE_PLUME = 12.0;
const SHAPE_HALO = 13.0;

// Extended WebGL2 INST_FRAG shape IDs (14..16 + 26..27 + 42..43) — see VFX_EXTRA_SDF_GLSL below
export const VFX_SHAPE_HEX_RING = 14.0;
export const VFX_SHAPE_CRESCENT = 15.0;
export const VFX_SHAPE_STARBURST = 16.0;
export const VFX_SHAPE_BOOMERANG = 26.0;
export const VFX_SHAPE_PHOTON_WAVE = 27.0;
export const VFX_SHAPE_HONEYCOMB_RING = 42.0;
export const VFX_SHAPE_ACCRETION_VORTEX = 43.0;

/**
 * Drop-in GLSL snippet to append right after the last built-in shape block in `INST_FRAG` inside `src/render/webglRenderer.ts`.
 * Uses 3-band Deep Rim -> Vibrant Body -> Luminous Tinted Core palettes (NO dead-white bleaching!).
 */
export const VFX_EXTRA_SDF_GLSL = `
  if (shape > 13.5 && shape < 14.5) {
    // 14: Six-Petal Geometric Snowflake Crystal Magic Circle + Dual Refractive Frost Rings
    vec2 a = abs(v_uv);
    float r = length(v_uv);
    float hex = max(a.x * 0.8660254 + a.y * 0.5, a.y) / 0.96;
    if (hex > 1.03) discard;
    float thick = clamp(param, 0.04, 0.36);
    float inner = 1.0 - thick;
    float band = smoothstep(inner - 0.042, inner + 0.015, hex) * smoothstep(1.0, 0.938, hex);
    float ridge = smoothstep(inner + thick * 0.25, inner + thick * 0.56, hex) * smoothstep(1.0, inner + thick * 0.72, hex);
    // Secondary refractive frost echo ring (translucent interior keeps foreground crystal clear!)
    float innerEcho = smoothstep(inner - 0.17, inner - 0.12, hex) * (1.0 - smoothstep(inner - 0.08, inner - 0.04, hex)) * 0.42;
    // 6-petal dendritic snowflake crystalline geometry inside the ring
    float ang = atan(v_uv.y, v_uv.x);
    float sector = 1.04719755; // 2*PI/6
    float localA = abs(mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5);
    float spokeDist = r * sin(localA);
    float spoke = smoothstep(0.034, 0.008, spokeDist) * smoothstep(inner - 0.30, inner - 0.06, r) * smoothstep(0.98, 0.84, r);
    // Chevron crystal branches branching off each of the 6 snowflake petals
    float chev1 = smoothstep(0.030, 0.008, abs(spokeDist - (r - (inner - 0.18)) * 0.65))
                * smoothstep(inner - 0.22, inner - 0.12, r) * smoothstep(inner + 0.02, inner - 0.04, r);
    float vertexGlow = pow(max(0.0001, cos(ang * 6.0)), 8.0) * band;
    float snowPattern = clamp(spoke * 0.72 + chev1 * 0.58, 0.0, 1.0);
    float alpha = v_color.a * clamp(band + innerEcho + snowPattern * 0.62, 0.0, 1.0);
    if (alpha < 0.012) discard;

    // 3-band Frost gradient: Deep Ice Abyss #0c68c8 -> Ice Crystal Cyan #28d8ff -> Frost Jade #a8fff8
    vec3 deepRim = mix(vec3(0.047, 0.408, 0.784), v_color.rgb * 0.62, 0.45);
    vec3 midBody = v_color.rgb * 1.18;
    vec3 frostCore = mix(v_color.rgb, vec3(0.659, 1.0, 0.973), 0.62);
    vec3 c = mix(deepRim, midBody, clamp(band * 0.85 + innerEcho * 0.6, 0.0, 1.0))
           + frostCore * (ridge * 0.68 + snowPattern * 0.72 + vertexGlow * 0.92 + flash * 0.35);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 14.5 && shape < 15.5) {
    // 15: Blade / Void Crescent Slash (Shadow Inner Arc + Neon Blade Edge + Twinkling Stardust Wake!)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float innerR = length(v_uv + vec2(0.34, 0.0));
    float arcMask = smoothstep(1.0, 0.88, r) * smoothstep(0.64, 0.82, innerR);
    float forwardFade = smoothstep(-0.42, 0.38, v_uv.x);
    float blade = arcMask * forwardFade;
    if (blade < 0.015) discard;
    float leadingCore = smoothstep(0.81, 0.94, r) * smoothstep(1.0, 0.91, r) * smoothstep(-0.08, 0.58, v_uv.x);
    float shadowInner = smoothstep(0.84, 0.68, r) * blade;
    float trailEdge = smoothstep(0.64, 0.75, innerR) * (1.0 - smoothstep(0.77, 0.88, innerR)) * forwardFade;
    // Fine sparkling stardust flecks dancing in the trailing blade wake
    float ang = atan(v_uv.y, v_uv.x);
    float dust = pow(max(0.0001, sin(ang * 28.0 + u_time * 14.0) * cos(r * 34.0 - u_time * 18.0)), 6.0) * trailEdge;

    // 3-band Blade gradient: Deep Obsidian Violet/Crimson Inner Shadow -> Neon Body -> Luminous Rose-Gold/Amber Edge
    vec3 shadowRim = mix(vec3(0.259, 0.039, 0.471), v_color.rgb * 0.42, 0.42);
    vec3 edgeCore = mix(v_color.rgb, vec3(1.0, 0.82, 0.62), 0.48);
    vec3 c = mix(v_color.rgb * 1.15, shadowRim, shadowInner * 0.68)
           + v_color.rgb * (trailEdge * 0.62)
           + edgeCore * (leadingCore * 1.18 + dust * 1.35 + flash * 0.28);
    fragColor = vec4(c, v_color.a * clamp(blade * 1.18, 0.0, 1.0));
    return;
  }

  if (shape > 15.5 && shape < 16.5) {
    // 16: Jewel-Diffraction 8-Ray Starburst Flare (Tinted Luminous Core + Thin-Film Prism Diffraction Ring!)
    vec2 sbA = abs(v_uv);
    float sbR = length(v_uv);
    if (sbR > 1.0) discard;
    float sbSharp = param > 0.01 ? param : 1.0;
    float sbCross = max(
      smoothstep(0.105 / sbSharp, 0.0, sbA.y) * pow(max(0.0001, 1.0 - sbA.x), 1.65),
      smoothstep(0.105 / sbSharp, 0.0, sbA.x) * pow(max(0.0001, 1.0 - sbA.y), 1.65)
    );
    vec2 sbDiag = abs(vec2(v_uv.x + v_uv.y, v_uv.x - v_uv.y) * 0.70710678);
    float sbDiagRay = max(
      smoothstep(0.078 / sbSharp, 0.0, sbDiag.y) * pow(max(0.0001, 1.0 - sbDiag.x * 1.22), 1.85),
      smoothstep(0.078 / sbSharp, 0.0, sbDiag.x) * pow(max(0.0001, 1.0 - sbDiag.y * 1.22), 1.85)
    ) * 0.88;
    float ang = atan(v_uv.y, v_uv.x);
    // Subtle iridescent diffraction ring tuned to the starburst's own hue
    float sbInX = (sbR - 0.56) / 0.042;
    float sbOutX = (sbR - 0.66) / 0.046;
    float sbHaloInner = exp(-(sbInX * sbInX));
    float sbHaloOuter = exp(-(sbOutX * sbOutX));
    vec3 prismRing = 0.56 + 0.44 * cos(6.2831853 * (ang * 0.32 + sbR * 0.65 - u_time * 0.6 + vec3(0.0, 0.33, 0.67)));
    vec3 sbDiffraction = v_color.rgb * (sbHaloOuter * 0.85) + mix(v_color.rgb, prismRing, 0.45) * (sbHaloInner * 0.62);
    float sbDiamond = smoothstep(0.32, 0.04, sbA.x + sbA.y);
    float sbCore = pow(max(0.0001, 1.0 - sbR * 2.15), 1.9);
    float sbInt = clamp(sbCross + sbDiagRay + sbCore * 1.15 + sbDiamond * 0.58 + (sbHaloInner + sbHaloOuter) * 0.34, 0.0, 1.35);
    if (sbInt < 0.015) discard;
    vec3 jewelCore = mix(v_color.rgb * 1.15, vec3(1.0, 0.94, 0.76), 0.42);
    vec3 sbCol = v_color.rgb * (1.22 + sbCross * 0.75 + sbDiagRay * 0.68)
               + sbDiffraction
               + jewelCore * (sbCore * 1.22 + sbCross * 0.68 + sbDiagRay * 0.42 + sbDiamond * 0.56);
    fragColor = vec4(sbCol, v_color.a * clamp(sbInt, 0.0, 1.0));
    return;
  }

  if (shape > 41.5 && shape < 42.5) {
    // 42: Sacred Hexagonal Honeycomb Aegis Forcefield Ring (Deep Emerald Rim -> Emerald Body -> Sacred Gold Core!)
    float r = length(v_uv);
    if (r > 1.0 || r < 0.36) discard;
    float thick = clamp(param, 0.06, 0.34);
    float innerR = 1.0 - thick;
    float ringEnv = smoothstep(innerR - 0.12, innerR + 0.02, r) * smoothstep(1.0, 0.93, r);
    float outerRim = smoothstep(0.91, 0.96, r) * smoothstep(1.0, 0.965, r);
    float innerRim = smoothstep(innerR - 0.03, innerR, r) * (1.0 - smoothstep(innerR + 0.01, innerR + 0.045, r));

    // Precision procedural hexagonal honeycomb lattice projected across the shield field
    vec2 hUv = v_uv * 9.5;
    vec2 s = vec2(1.0, 1.7320508);
    vec2 hA = mod(hUv, s) - s * 0.5;
    vec2 hB = mod(hUv - s * 0.5, s) - s * 0.5;
    vec2 gv = dot(hA, hA) < dot(hB, hB) ? hA : hB;
    vec2 ag = abs(gv);
    float hexD = 0.5 - max(ag.x * 0.8660254 + ag.y * 0.5, ag.y);
    float cellWire = smoothstep(0.085, 0.015, hexD);
    float shimmer = 0.76 + 0.24 * sin(u_time * 9.0 - r * 14.0 + atan(v_uv.y, v_uv.x) * 6.0);

    float pattern = clamp(outerRim * 1.15 + innerRim * 0.82 + ringEnv * (0.14 + cellWire * 0.88), 0.0, 1.2);
    float alpha = v_color.a * clamp(pattern, 0.0, 1.0);
    if (alpha < 0.015) discard;
    vec3 deepEmerald = vec3(0.047, 0.533, 0.345);
    vec3 sacredGold = vec3(1.0, 0.902, 0.533);
    vec3 c = mix(deepEmerald, v_color.rgb * 1.18, clamp(ringEnv + cellWire * 0.65, 0.0, 1.0)) * shimmer
           + sacredGold * (outerRim * 0.78 + cellWire * ringEnv * 0.42 + flash * 0.35);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape > 42.5 && shape < 43.5) {
    // 43: Multi-Arm Rotating Chromatic Singularity Accretion Vortex + Gravitational Lensing Gold-Violet Halo
    // param encodes mode: 0=Void (violet/magenta), 1=Stellar (molten gold/crimson), 2=Cryo (ice-cyan/cobalt)
    float r = length(v_uv);
    if (r > 1.0 || r < 0.14) discard;
    float ang = atan(v_uv.y, v_uv.x);
    float swirl = ang + log(max(r, 0.08)) * 3.8 - u_time * 4.2;
    float armA = pow(max(0.0001, 0.5 + 0.5 * sin(swirl * 3.0)), 2.6);
    float armB = pow(max(0.0001, 0.5 + 0.5 * sin(swirl * 3.0 + 3.14159265)), 3.0);
    float radialEnv = smoothstep(0.18, 0.38, r) * smoothstep(1.0, 0.42, r);
    // Razor gravitational-lensing photon ring hugging the abyssal event horizon + outer lensing echo
    float dPhoton = (r - 0.28) / 0.042;
    float dLens = (r - 0.82) / 0.042;
    float photonRing = exp(-(dPhoton * dPhoton));
    float lensRing = exp(-(dLens * dLens)) * 0.74;

    vec3 colA;
    vec3 colB;
    vec3 lensCol;
    if (param > 1.5) {
      // Cryo Singularity
      colA = vec3(0.157, 0.847, 1.0);
      colB = vec3(0.24, 0.34, 1.0);
      lensCol = vec3(0.659, 1.0, 0.973);
    } else if (param > 0.5) {
      // Stellar Collapse
      colA = vec3(1.0, 0.353, 0.094);
      colB = vec3(0.82, 0.12, 0.32);
      lensCol = vec3(1.0, 0.878, 0.4);
    } else {
      // Abyssal Void Singularity (Purple-Magenta / Indigo Dual Spiral + Gold-Violet Lensing Ring!)
      colA = vec3(0.62, 0.18, 1.0);
      colB = vec3(1.0, 0.16, 0.62);
      lensCol = vec3(1.0, 0.82, 0.44);
    }

    vec3 spiralCol = colA * (armA * 1.12) + colB * (armB * 1.08);
    vec3 c = spiralCol * radialEnv
           + mix(colA, lensCol, 0.65) * (photonRing * 1.25)
           + mix(colB, lensCol, 0.55) * (lensRing * 0.94);
    float alpha = v_color.a * clamp((armA + armB) * 0.42 * radialEnv + photonRing * 0.96 + lensRing * 0.76, 0.0, 1.0);
    if (alpha < 0.015) discard;
    fragColor = vec4(c, alpha);
    return;
  }

  discard;
`;

/**
 * Optional alpha-blended (non-additive) pass for dark Singularity event horizon cores.
 * Call in WebGL2Renderer Pass 2 before flushing alpha-blended instances for deep pitch-black cores.
 */
export function pushVfxOpaqueInstances(
  vfx: VfxSystemManager,
  _theme: ThemePalette,
  _simTime: number,
  pushInstance: PushInstanceFn,
): void {
  const sing = vfx.singularities;
  for (let i = 0; i < sing.count; i++) {
    const lifeFrac = sing.life[i] / sing.maxLife[i];
    const collapseScale = lifeFrac < 0.16 ? 0.55 + (lifeFrac / 0.16) * 0.45 : 1.0;
    const coreDia = sing.coreRadius[i] * 2.1 * collapseScale;
    pushInstance(sing.x[i], sing.y[i], coreDia, coreDia, 0, SHAPE_GLOW, 0, 0, 0.01, 0.005, 0.025, 0.96);
  }
}

/**
 * Main additive WebGL2 VFX emitter — call ONCE inside WebGL2Renderer Pass 3 (additive pass).
 * Strictly zero heap allocations per frame.
 */
export function pushVfxInstances(
  vfx: VfxSystemManager,
  _theme: ThemePalette,
  simTime: number,
  pushInstance: PushInstanceFn,
  lightWaveStrength = 1.0,
): void {
  const solRim = ELEMENTAL_PALETTES.solar.rim;
  const solP = ELEMENTAL_PALETTES.solar.primary;
  const solC = ELEMENTAL_PALETTES.solar.core;
  const frRim = ELEMENTAL_PALETTES.frost.rim;
  const frP = ELEMENTAL_PALETTES.frost.primary;
  const frC = ELEMENTAL_PALETTES.frost.core;
  const vdRim = ELEMENTAL_PALETTES.void.rim;
  const vdP = ELEMENTAL_PALETTES.void.primary;
  const vdC = ELEMENTAL_PALETTES.void.core;
  const infRim = ELEMENTAL_PALETTES.contagion.rim;
  const infP = ELEMENTAL_PALETTES.contagion.primary;
  const infC = ELEMENTAL_PALETTES.contagion.core;
  const blRim = ELEMENTAL_PALETTES.blade.rim;
  const blP = ELEMENTAL_PALETTES.blade.primary;
  const blC = ELEMENTAL_PALETTES.blade.core;
  const msRim = ELEMENTAL_PALETTES.missile.rim;
  const msP = ELEMENTAL_PALETTES.missile.primary;
  const msC = ELEMENTAL_PALETTES.missile.core;
  const aeRim = ELEMENTAL_PALETTES.aegis.rim;
  const aeP = ELEMENTAL_PALETTES.aegis.primary;
  const aeC = ELEMENTAL_PALETTES.aegis.core;
  const ltRim = ELEMENTAL_PALETTES.lightning.rim;
  const ltP = ELEMENTAL_PALETTES.lightning.primary;
  const ltC = ELEMENTAL_PALETTES.lightning.core;
  const chRim = ELEMENTAL_PALETTES.chrono.rim;
  const chP = ELEMENTAL_PALETTES.chrono.primary;
  const chC = ELEMENTAL_PALETTES.chrono.core;
  const prRim = ELEMENTAL_PALETTES.prism.rim;
  const prP = ELEMENTAL_PALETTES.prism.primary;
  const prC = ELEMENTAL_PALETTES.prism.core;

  // 1. Plasma Wake Nodes & Molten Heat-Wave Ribbons (Crimson Rim #c81828 -> Flame Orange #ff5a18 -> Amber Gold #ffe066)
  const wake = vfx.plasmaWake;
  for (let i = 0; i < wake.count; i++) {
    const t = wake.life[i] / wake.maxLife[i];
    const x = wake.x[i];
    const y = wake.y[i];
    const rad = wake.radius[i] * (0.65 + 0.35 * t);
    const isHot = wake.heat[i] > 0.5;
    const r = isHot ? solRim[0] : solP[0];
    const g = isHot ? solRim[1] : solP[1];
    const b = isHot ? solRim[2] : solP[2];

    // Deep crimson outer molten wash (translucent L3 fill!) + crisp rolling heat-wave ring (param = -0.22 activates flame turbulence!)
    pushInstance(x, y, rad * 1.54, rad * 1.54, 0, SHAPE_GLOW, 0, 0, solRim[0], solRim[1], solRim[2], t * 0.15);
    pushInstance(x, y, rad * 1.48, rad * 1.48, wake.spin[i] * 0.5, SHAPE_RING, -0.22, 0, solP[0], solP[1], solP[2], t * 0.58);
    // Spinning amber-gold ember core crystal (tinted gold, never white!)
    pushInstance(x, y, rad * 0.76, rad * 0.76, wake.spin[i], SHAPE_DIAMOND, 0, 0, solC[0], solC[1], solC[2], t * 0.56);

    // Connect consecutive fresh wake nodes into a glowing 2-band magma ribbon
    if (i > 0) {
      const px = wake.x[i - 1];
      const py = wake.y[i - 1];
      const dx = x - px;
      const dy = y - py;
      const dSq = dx * dx + dy * dy;
      if (dSq > 16 && dSq < 92 * 92) {
        const dist = Math.sqrt(dSq);
        const ang = Math.atan2(dy, dx);
        pushInstance((x + px) * 0.5, (y + py) * 0.5, dist + 14, rad * 0.76, ang, SHAPE_BEAM, 0, 0, r, g, b, t * 0.34);
        pushInstance((x + px) * 0.5, (y + py) * 0.5, dist + 6, rad * 0.25, ang, SHAPE_BEAM, 0, 0, solC[0], solC[1], solC[2], t * 0.44);
      }
    }
  }

  // 2. Frost Novas (6-Petal Geometric Snowflake Crystal Circle + Dual Refractive Frost Rings!) + Chilled Marks
  const novas = vfx.frostNovas;
  for (let i = 0; i < novas.count; i++) {
    const t = novas.life[i] / novas.maxLife[i];
    const x = novas.x[i];
    const y = novas.y[i];
    const rad = novas.radius[i];
    const rot = novas.rot[i];

    // Deep ice abyss outer refraction ring (crisp contour!)
    pushInstance(x, y, rad * 2.16, rad * 2.16, rot, SHAPE_RING, 0.044, 0, frRim[0], frRim[1], frRim[2], t * 0.68);
    // Primary 6-petal snowflake crystalline frost magic ring
    pushInstance(x, y, rad * 2.02, rad * 2.02, rot, VFX_SHAPE_HEX_RING, 0.15, 0.24, frP[0], frP[1], frP[2], t * 0.82);
    // Counter-rotated frost-jade inner refractive hex (airy watercolor transparency!)
    pushInstance(x, y, rad * 1.66, rad * 1.66, -rot * 0.8 + 0.5236, VFX_SHAPE_HEX_RING, 0.09, 0.1, frC[0], frC[1], frC[2], t * 0.50);
    // Deep sapphire chill pool whisper (reduced interior fill so enemies/bullets stay 100% readable)
    pushInstance(x, y, rad * 1.08, rad * 1.08, 0, SHAPE_GLOW, 0, 0, frRim[0], frRim[1], frRim[2], t * 0.08);
  }

  const fMarks = vfx.frostMarks;
  for (let i = 0; i < fMarks.count; i++) {
    const sz = fMarks.size[i] * 1.5;
    const a = fMarks.alpha[i];
    pushInstance(
      fMarks.x[i],
      fMarks.y[i],
      sz,
      sz,
      fMarks.rot[i] + simTime * 1.2,
      VFX_SHAPE_HEX_RING,
      0.22,
      0.16,
      frP[0],
      frP[1],
      frP[2],
      a * 0.76,
    );
  }

  // 3. Singularity Black Holes / Gravity Wells / Cryo Singularity / Stellar Collapse (Multi-Arm Spiral Accretion Vortex!)
  const sing = vfx.singularities;
  for (let i = 0; i < sing.count; i++) {
    const lifeFrac = sing.life[i] / sing.maxLife[i];
    const x = sing.x[i];
    const y = sing.y[i];
    const rad = sing.radius[i];
    const coreR = sing.coreRadius[i];
    const spin = sing.spinAngle[i];
    const pulse = 0.9 + 0.1 * Math.sin(simTime * 16.0 + i);
    const collapseWarn = lifeFrac < 0.2 ? 1.0 + (0.2 - lifeFrac) * 2.1 : 1.0;

    const isStellar = sing.isStellar[i] !== 0;
    const wellMode = sing.wellMode[i]; // 0=singularity, 1=gravityWell, 2=fusionCryoSingularity
    const vortexMode = wellMode >= 2 ? 2.0 : isStellar ? 1.0 : 0.0;
    const rimCol = wellMode >= 2 ? frRim : isStellar ? solRim : vdRim;
    const mainCol = wellMode >= 2 ? frP : isStellar ? solP : vdP;
    const lensCol = wellMode >= 2 ? frC : isStellar ? solC : solC; // Gold-violet gravitational lensing ring!

    // Outer subtle gravitational horizon wash (L3 translucent fill!)
    pushInstance(x, y, rad * 1.32, rad * 1.32, 0, SHAPE_GLOW, 0, 0, rimCol[0], rimCol[1], rimCol[2], 0.16);
    // Multi-arm rotating dual-hue accretion vortex disk (translucent jewel ribbon, never smudges foreground!)
    pushInstance(
      x,
      y,
      rad * 1.62 * pulse,
      rad * 1.62 * pulse,
      spin,
      VFX_SHAPE_ACCRETION_VORTEX,
      vortexMode,
      0,
      mainCol[0],
      mainCol[1],
      mainCol[2],
      0.66,
    );
    // Outer segmented gravitational-lensing refraction halo (gold-violet contrast!)
    pushInstance(x, y, rad * 1.18, rad * 1.18, -spin * 0.75, SHAPE_HALO, 0, 0, lensCol[0], lensCol[1], lensCol[2], 0.56);
    // Razor luminous photon sphere hugging the abyssal black core
    pushInstance(
      x,
      y,
      coreR * 2.26 * collapseWarn,
      coreR * 2.26 * collapseWarn,
      0,
      SHAPE_RING,
      0.08,
      0,
      lensCol[0] * 1.08,
      lensCol[1] * 1.05,
      lensCol[2] * 1.08,
      0.88,
    );
  }

  // 4. Contagion Link Tethers (Deep Orchid #6e0c78 -> Vivid Neon Magenta #ff24b8 -> Luminous Orchid Core #ffa4eb)
  const links = vfx.contagionLinks;
  for (let i = 0; i < links.count; i++) {
    const t = links.life[i] / links.maxLife[i];
    const x1 = links.x1[i];
    const y1 = links.y1[i];
    const x2 = links.x2[i];
    const y2 = links.y2[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) continue;
    const ang = Math.atan2(dy, dx);
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const flicker = 0.8 + 0.2 * Math.sin(simTime * 36.0 + links.pulsePhase[i]);

    pushInstance(mx, my, dist + 10, 14.0 * t, ang, SHAPE_BEAM, 0, 0, infRim[0], infRim[1], infRim[2], t * 0.58 * flicker);
    pushInstance(mx, my, dist + 6, 8.6 * t, ang, SHAPE_BEAM, 1.0, 0, infP[0], infP[1], infP[2], t * 0.82 * flicker);
    pushInstance(mx, my, dist + 2, 3.2 * t, ang, SHAPE_BEAM, 0, 0, infC[0], infC[1], infC[2], t * 0.85);
    pushInstance(x2, y2, 20 * t, 20 * t, simTime * 6 + i, SHAPE_DIAMOND, 0, 0, infP[0], infP[1], infP[2], t * 0.72);
  }

  // 5. Orbital Sweeping High-Energy Lasers (Prism Spectral Dispersion Ribbon — Flowing Energy + Rainbow Edges!)
  const lasers = vfx.orbitalLasers;
  for (let i = 0; i < lasers.count; i++) {
    const t = lasers.life[i] / lasers.maxLife[i];
    const fade = t < 0.18 ? t / 0.18 : t > 0.88 ? (1 - t) / 0.12 : 1.0;
    const ox = lasers.originX[i];
    const oy = lasers.originY[i];
    const ang = lasers.angle[i];
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const len = lasers.length[i];
    const w = lasers.width[i] * (0.88 + 0.12 * Math.sin(simTime * 38.0 + i)) * fade;
    const mx = ox + cosA * (len * 0.5);
    const my = oy + sinA * (len * 0.5);
    const r = lasers.r[i];
    const g = lasers.g[i];
    const b = lasers.b[i];

    // Layer 1: Wide jewel-toned outer aura sheath (translucent so bullets/hero shine straight through!)
    pushInstance(mx, my, len + 26, w * 2.45, ang, SHAPE_BEAM, 2.0, 0, r * 0.92, g * 0.92, b * 1.05, 0.28 * fade);
    // Layer 2: Prismatic flowing energy ribbon with real thin-film spectral rainbow edges (param = 2.0!)
    pushInstance(mx, my, len + 12, w * 1.24, ang, SHAPE_BEAM, 2.0, 0, r * 1.12, g * 1.12, b * 1.14, 0.84 * fade);
    // Layer 3: Luminous cyan-gold tinted filament spine (NEVER dead white!)
    pushInstance(
      mx,
      my,
      len,
      w * 0.4,
      ang,
      SHAPE_BEAM,
      0,
      0,
      Math.min(1.15, r * 0.55 + prC[0] * 0.52),
      Math.min(1.15, g * 0.55 + prC[1] * 0.52),
      Math.min(1.15, b * 0.55 + prC[2] * 0.52),
      0.8 * fade,
    );

    const emitX = ox + cosA * 22;
    const emitY = oy + sinA * 22;
    pushInstance(emitX, emitY, w * 2.0, w * 2.0, 0, SHAPE_GLOW, 0, 0, r, g, b, 0.36 * fade);
    pushInstance(emitX, emitY, w * 1.5, w * 1.5, simTime * 6, VFX_SHAPE_STARBURST, 1.25, 0, prP[0], prP[1], prP[2], 0.74 * fade);

    const tipX = ox + cosA * len;
    const tipY = oy + sinA * len;
    pushInstance(tipX, tipY, w * 1.95, w * 1.95, -simTime * 8, VFX_SHAPE_STARBURST, 1.15, 0, r, g, b, 0.78 * fade);
  }

  // 6. Homing Prism Missiles (Barrage Emerald-Jade #0c9868 -> #28f0a8 -> Pale Gold #e8ff90 + Guidance Lock Ring)
  const ms = vfx.homingMissiles;
  for (let i = 0; i < ms.count; i++) {
    // Harmonize with distinct Barrage Emerald-Gold / missile tint for crisp 3-band exhaust separation
    const r = ms.r[i] * 0.45 + msP[0] * 0.55;
    const g = ms.g[i] * 0.45 + msP[1] * 0.55;
    const b = ms.b[i] * 0.45 + msP[2] * 0.55;
    const tCount = ms.trailCount[i];
    const head = ms.trailHead[i];
    const base = i * MISSILE_TRAIL_LEN;

    let prevX = ms.x[i];
    let prevY = ms.y[i];
    for (let step = 0; step < tCount; step++) {
      const slot = (head - step + MISSILE_TRAIL_LEN) % MISSILE_TRAIL_LEN;
      const tx = ms.trailX[base + slot];
      const ty = ms.trailY[base + slot];
      const dx = prevX - tx;
      const dy = prevY - ty;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 160) {
        const segFrac = 1 - step / MISSILE_TRAIL_LEN;
        const segAng = Math.atan2(dy, dx);
        const segMx = (prevX + tx) * 0.5;
        const segMy = (prevY + ty) * 0.5;
        // 2-band colored propulsion wake: deep emerald-teal outer tail -> pale-gold inner streak
        pushInstance(
          segMx,
          segMy,
          dist + 5,
          9.2 * segFrac,
          segAng,
          SHAPE_BEAM,
          1.0,
          0,
          msRim[0] * (1 - segFrac) + r * segFrac,
          msRim[1] * (1 - segFrac) + g * segFrac,
          msRim[2] * (1 - segFrac) + b * segFrac,
          segFrac * 0.78,
        );
        pushInstance(segMx, segMy, dist + 2, 3.0 * segFrac, segAng, SHAPE_BEAM, 0, 0, msC[0], msC[1], msC[2], segFrac * 0.8);
      }
      prevX = tx;
      prevY = ty;
    }

    const mx = ms.x[i];
    const my = ms.y[i];
    const ang = ms.angle[i];
    // Contrasting warm-gold / emerald guidance collar + thruster plume + faceted diamond warhead
    pushInstance(mx - Math.cos(ang) * 10, my - Math.sin(ang) * 10, 17, 7.6, ang, SHAPE_PLUME, i * 0.7, 0, msP[0], msP[1], msP[2], 0.86);
    pushInstance(mx, my, 22, 12.5, ang, SHAPE_DIAMOND, 0, 0, msC[0], msC[1], msC[2], 0.96);
    pushInstance(mx, my, 20, 20, simTime * 5 + i, SHAPE_HALO, 0, 0, msRim[0], msRim[1], msRim[2], 0.52);
  }

  // 7. Wingman Drones & High-Frequency Lock-on Beams (Emerald-Jade + Pale Gold Core)
  const dBeams = vfx.droneBeams;
  for (let i = 0; i < dBeams.count; i++) {
    const t = dBeams.life[i] / dBeams.maxLife[i];
    const x1 = dBeams.x1[i];
    const y1 = dBeams.y1[i];
    const x2 = dBeams.x2[i];
    const y2 = dBeams.y2[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) continue;
    const ang = Math.atan2(dy, dx);
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const w = dBeams.width[i];

    pushInstance(mx, my, dist + 6, w * 2.15 * t, ang, SHAPE_BEAM, 1.0, 0, msP[0], msP[1], msP[2], t * 0.82);
    pushInstance(mx, my, dist, w * 0.68 * t, ang, SHAPE_BEAM, 0, 0, msC[0], msC[1], msC[2], t * 0.9);
    pushInstance(x2, y2, 18 * t, 18 * t, simTime * 8 + i, VFX_SHAPE_STARBURST, 1.25, 0, msP[0], msP[1], msP[2], t * 0.72);
  }

  const drones = vfx.wingmanDrones;
  for (let i = 0; i < drones.count; i++) {
    const x = drones.x[i];
    const y = drones.y[i];
    const ang = drones.aimAngle[i];
    const flash = drones.muzzleFlash[i];

    pushInstance(x, y, 34, 34, simTime * 2.4 + i, SHAPE_HALO, 0, 0, msRim[0], msRim[1], msRim[2], 0.52);
    pushInstance(x, y, 24, 18, ang, SHAPE_DART, 0.9, flash * 0.5, msP[0], msP[1], msP[2], 0.98);
    pushInstance(x, y, 10, 10, ang + simTime * 3, SHAPE_CRYSTAL, 1.0, flash * 0.6, msC[0], msC[1], msC[2], 0.96);
    if (flash > 0.05) {
      const fx = x + Math.cos(ang) * 14;
      const fy = y + Math.sin(ang) * 14;
      pushInstance(fx, fy, 18 * flash, 18 * flash, 0, SHAPE_GLOW, 0, 0, msC[0], msC[1], msC[2], flash * 0.72);
    }
  }

  // 8. Supernova Crescent Slashes / Void Scythes / Solar Blade Tide (Shadow Inner Arc + Neon Magenta/Crimson Blade + Stardust)
  const cr = vfx.crescents;
  for (let i = 0; i < cr.count; i++) {
    const t = cr.life[i] / cr.maxLife[i];
    const x = cr.x[i];
    const y = cr.y[i];
    const ang = cr.angle[i];
    const dia = cr.radius[i] * 2.0;
    const isSolar = cr.isSolar[i] !== 0;
    const r = isSolar ? solP[0] : cr.r[i] * 0.55 + blP[0] * 0.45;
    const g = isSolar ? solP[1] : cr.g[i] * 0.55 + blP[1] * 0.45;
    const b = isSolar ? solP[2] : cr.b[i] * 0.55 + blP[2] * 0.45;
    const rim = isSolar ? solRim : blRim;

    // Deep obsidian-violet / crimson trailing shadow crescent (translucent silk!)
    const backX = x - Math.cos(ang) * 15;
    const backY = y - Math.sin(ang) * 15;
    pushInstance(backX, backY, dia * 0.92, dia * 0.92, ang, VFX_SHAPE_CRESCENT, 0.85, 0, rim[0], rim[1], rim[2], t * 0.46);
    // Primary blazing neon blade crescent (rose-gold / amber leading edge built into Shape 15!)
    pushInstance(x, y, dia, dia, ang, VFX_SHAPE_CRESCENT, 1.0, 0.25, r, g, b, t * 0.88);
  }

  // 9. Chain Lightning Jagged Arcs & Crackling Electric Starburst Nodes (Indigo #2a2eff -> Electric Violet #6a78ff -> Sky Cyan #a8f0ff)
  const segs = vfx.lightningSegments;
  for (let i = 0; i < segs.count; i++) {
    const t = segs.life[i] / segs.maxLife[i];
    const x1 = segs.x1[i];
    const y1 = segs.y1[i];
    const x2 = segs.x2[i];
    const y2 = segs.y2[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    const ang = Math.atan2(dy, dx);
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const w = segs.width[i];

    // Deep indigo outer electric halo
    pushInstance(mx, my, dist + 10, w * 3.1 * t, ang, SHAPE_BEAM, 3.0, 0, ltRim[0], ltRim[1], ltRim[2], t * 0.64);
    // Jagged pulsing electric violet-cyan arc (param = 3.0 activates electric plasma sawtooth waveform!)
    pushInstance(
      mx,
      my,
      dist + 6,
      w * 1.95 * t,
      ang,
      SHAPE_BEAM,
      3.0,
      0,
      segs.r[i] * 0.45 + ltP[0] * 0.55,
      segs.g[i] * 0.45 + ltP[1] * 0.55,
      segs.b[i] * 0.45 + ltP[2] * 0.55,
      t * 0.92,
    );
    // Luminous sky-cyan core filament (#a8f0ff, NEVER bleached white!)
    pushInstance(mx, my, dist + 2, w * 0.62 * t, ang, SHAPE_BEAM, 3.0, 0, ltC[0] * 1.15, ltC[1] * 1.15, ltC[2] * 1.18, t * 0.95);
  }

  const lNodes = vfx.lightningNodes;
  for (let i = 0; i < lNodes.count; i++) {
    const t = lNodes.life[i] / lNodes.maxLife[i];
    const rad = lNodes.radius[i] * (0.65 + 0.55 * (1 - t));
    pushInstance(lNodes.x[i], lNodes.y[i], rad * 2.1, rad * 2.1, simTime * 11 + i, VFX_SHAPE_STARBURST, 1.35, 0, ltP[0], ltP[1], ltP[2], t * 0.92);
    pushInstance(lNodes.x[i], lNodes.y[i], rad * 1.65, rad * 1.65, 0, SHAPE_RING, 0.14, 0, ltRim[0], ltRim[1], ltRim[2], t * 0.72);
  }

  // 10. Crit Starburst Flares (Rich Dual-Color Jewel Starbursts, zero flat white bloom!)
  const sb = vfx.starbursts;
  for (let i = 0; i < sb.count; i++) {
    const t = sb.life[i] / sb.maxLife[i];
    const sc = sb.scale[i];
    const x = sb.x[i];
    const y = sb.y[i];
    const r = sb.r[i];
    const g = sb.g[i];
    const b = sb.b[i];

    pushInstance(x, y, sc * 2.0, sc * 2.0, sb.rot[i], VFX_SHAPE_STARBURST, 1.15, 0.25, r, g, b, t * 0.88);
    pushInstance(x, y, sc * 1.18, sc * 1.18, -sb.rot[i] + Math.PI * 0.25, VFX_SHAPE_STARBURST, 1.4, 0.35, solC[0], solC[1], solC[2], t * 0.72);
    pushInstance(x, y, sc * 0.92, sc * 0.92, 0, SHAPE_GLOW, 0, 0, r, g, b, t * 0.11);
  }

  // 11. Quantum Prism Boomerangs + Obsidian-Violet / Neon-Magenta / Rose-Gold Ribbons
  const bm = vfx.boomerangs;
  for (let i = 0; i < bm.count; i++) {
    const x = bm.x[i];
    const y = bm.y[i];
    const dia = bm.radius[i] * 2.15;

    const tCount = bm.trailCount[i];
    const head = bm.trailHead[i];
    const base = i * BOOMERANG_TRAIL_LEN;
    let prevX = x;
    let prevY = y;
    for (let step = 0; step < tCount; step++) {
      const slot = (head - step + BOOMERANG_TRAIL_LEN) % BOOMERANG_TRAIL_LEN;
      const tx = bm.trailX[base + slot];
      const ty = bm.trailY[base + slot];
      const dx = prevX - tx;
      const dy = prevY - ty;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 200) {
        const segFrac = 1 - step / BOOMERANG_TRAIL_LEN;
        const segAng = Math.atan2(dy, dx);
        const mx = (prevX + tx) * 0.5;
        const my = (prevY + ty) * 0.5;
        pushInstance(
          mx,
          my,
          dist + 6,
          13.0 * segFrac,
          segAng,
          SHAPE_BEAM,
          1.0,
          0,
          blRim[0] * (1 - segFrac) + blP[0] * segFrac,
          blRim[1] * (1 - segFrac) + blP[1] * segFrac,
          blRim[2] * (1 - segFrac) + blP[2] * segFrac,
          segFrac * 0.76,
        );
        pushInstance(mx, my, dist + 2, 3.8 * segFrac, segAng, SHAPE_BEAM, 0, 0, blC[0], blC[1], blC[2], segFrac * 0.82);
      }
      prevX = tx;
      prevY = ty;
    }

    pushInstance(x, y, dia * 1.16, dia * 1.16, 0, SHAPE_GLOW, 0, 0, blRim[0], blRim[1], blRim[2], 0.18);
    pushInstance(x, y, dia, dia, bm.spin[i], VFX_SHAPE_BOOMERANG, 1.0, 0.28, blP[0] * 1.15, blP[1] * 1.15, blP[2] * 1.18, 0.94);
    pushInstance(x, y, dia * 0.82, dia * 0.82, -bm.spin[i] * 1.3, SHAPE_RING, 0.08, 0, blC[0], blC[1], blC[2], 0.62);
  }

  // 12. Star-Abyss Mortar Shells & Rolling Heat-Wave Magma / Chrono Zones (translucent ground fill, crisp perimeter!)
  const mZones = vfx.mortarZones;
  for (let i = 0; i < mZones.count; i++) {
    const t = mZones.life[i] / mZones.maxLife[i];
    const dia = mZones.radius[i] * 2.0;
    const isChrono = mZones.isChrono[i] !== 0;
    if (isChrono) {
      // Chrono Judgement: crisp golden clock-dial zone ring + airy translucent blue fill
      pushInstance(mZones.x[i], mZones.y[i], dia, dia, simTime * 0.4 + i, SHAPE_RING, -0.5, 0, chP[0], chP[1], chP[2], t * 0.78);
      pushInstance(mZones.x[i], mZones.y[i], dia * 0.78, dia * 0.78, -simTime * 1.2 + i, SHAPE_HALO, 0, 0, chC[0], chC[1], chC[2], t * 0.48);
      pushInstance(mZones.x[i], mZones.y[i], dia * 0.66, dia * 0.66, 0, SHAPE_GLOW, 0, 0, chRim[0], chRim[1], chRim[2], t * 0.13);
    } else {
      // Solar Magma Pool: crisp turbulent flame-wave perimeter + restrained translucent molten ground fill!
      pushInstance(mZones.x[i], mZones.y[i], dia, dia, simTime * 0.8 + i, SHAPE_RING, -0.22, 0, solP[0], solP[1], solP[2], t * 0.76);
      pushInstance(mZones.x[i], mZones.y[i], dia * 0.76, dia * 0.76, -simTime * 1.4 + i, SHAPE_HALO, 0, 0, solC[0], solC[1], solC[2], t * 0.44);
      pushInstance(mZones.x[i], mZones.y[i], dia * 0.68, dia * 0.68, 0, SHAPE_GLOW, 0, 0, solRim[0], solRim[1], solRim[2], t * 0.14);
    }
  }

  const mShells = vfx.mortarShells;
  for (let i = 0; i < mShells.count; i++) {
    const prog = mShells.progress[i];
    const tx = mShells.targetX[i];
    const ty = mShells.targetY[i];
    const rad = mShells.blastRadius[i];
    const isChrono = mShells.isChrono[i] !== 0;
    const rim = isChrono ? chRim : solRim;
    const body = isChrono ? chP : solP;
    const core = isChrono ? chC : solC;

    pushInstance(tx, ty, rad * 2.0, rad * 2.0, 0, SHAPE_RING, isChrono ? -0.5 : -0.22, 0, body[0], body[1], body[2], 0.28 + prog * 0.44);
    pushInstance(tx, ty, rad * 2.0 * (1 - prog * 0.8), rad * 2.0 * (1 - prog * 0.8), simTime * 3, SHAPE_HALO, 0, 0, core[0], core[1], core[2], 0.4 + prog * 0.36);
    pushInstance(mShells.x[i], mShells.y[i], 30, 30, simTime * 9 + i, VFX_SHAPE_STARBURST, 1.15, 0.3, core[0], core[1], core[2], 0.92);
    pushInstance(mShells.x[i], mShells.y[i], 34, 34, 0, SHAPE_GLOW, 0, 0, rim[0], rim[1], rim[2], 0.34);
  }

  // 13. Mirror Turrets / Phase Turrets & Refracted Spectral Prism Beams
  const mBeams = vfx.mirrorBeams;
  for (let i = 0; i < mBeams.count; i++) {
    const t = mBeams.life[i] / mBeams.maxLife[i];
    const x1 = mBeams.x1[i];
    const y1 = mBeams.y1[i];
    const x2 = mBeams.x2[i];
    const y2 = mBeams.y2[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) continue;
    const ang = Math.atan2(dy, dx);
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const w = mBeams.width[i];
    const r = mBeams.r[i];
    const g = mBeams.g[i];
    const b = mBeams.b[i];
    // Prismatic rainbow-edge refracted laser (param = 2.0) + tinted luminous core
    pushInstance(mx, my, dist + 10, w * 2.3 * t, ang, SHAPE_BEAM, 2.0, 0, r * 1.12, g * 1.12, b * 1.16, t * 0.86);
    pushInstance(
      mx,
      my,
      dist + 3,
      w * 0.68 * t,
      ang,
      SHAPE_BEAM,
      0,
      0,
      Math.min(1.18, r * 0.58 + prC[0] * 0.52),
      Math.min(1.18, g * 0.58 + prC[1] * 0.52),
      Math.min(1.18, b * 0.58 + prC[2] * 0.52),
      t * 0.9,
    );
  }

  const turrets = vfx.mirrorTurrets;
  for (let i = 0; i < turrets.count; i++) {
    const x = turrets.x[i];
    const y = turrets.y[i];
    const ang = turrets.angle[i];
    const pFlash = turrets.pulse[i];
    const isPhase = turrets.turretKind[i] !== 0;
    const tRim = isPhase ? vdRim : prRim;
    const tBody = isPhase ? vdP : prP;
    const tCore = isPhase ? vdC : prC;
    pushInstance(x, y, 44, 44, -ang, SHAPE_HALO, 0, 0, tRim[0], tRim[1], tRim[2], 0.58 + pFlash * 0.32);
    pushInstance(x, y, 25, 25, ang, SHAPE_CRYSTAL, 1.0, pFlash * 0.55, tBody[0], tBody[1], tBody[2], 0.98);
    pushInstance(x, y, 12, 12, -ang * 2, SHAPE_DIAMOND, 0, pFlash * 0.5, tCore[0], tCore[1], tCore[2], 0.95);
  }

  // 14. Chrono Nova Time-Dilation Rings (Golden Clock-Dial Ticks #ffe47a + Celestial Sapphire #2232c2 / #4ab8ff!)
  const cNovas = vfx.chronoNovas;
  for (let i = 0; i < cNovas.count; i++) {
    const t = cNovas.life[i] / cNovas.maxLife[i];
    const rad = cNovas.radius[i];
    const x = cNovas.x[i];
    const y = cNovas.y[i];
    // Golden Clock-Dial Tick Ring (param = -0.5 renders 12 major + 36 minor golden clock ticks!)
    pushInstance(x, y, rad * 2.04, rad * 2.04, cNovas.rot[i] * 0.35, SHAPE_RING, -0.5, 0, chP[0], chP[1], chP[2], t * 0.86);
    // Rotating golden clock-hand halo
    pushInstance(x, y, rad * 1.76, rad * 1.76, cNovas.rot[i], SHAPE_HALO, 0, 0, chC[0], chC[1], chC[2], t * 0.62);
    // Inner celestial cobalt refraction ring
    pushInstance(x, y, rad * 1.24, rad * 1.24, -cNovas.rot[i] * 1.4, SHAPE_RING, 0.045, 0, chRim[0], chRim[1], chRim[2], t * 0.46);
  }

  // 15. Expanding Multi-Harmonic Optical Photon Wavefronts (Translucent Dual-Color Jewel Harmonics!)
  if (lightWaveStrength > 0.01) {
    const pw = vfx.photonWaves;
    const lwGain = Math.min(1.25, lightWaveStrength);
    for (let i = 0; i < pw.count; i++) {
      const t = pw.life[i] / pw.maxLife[i];
      const rad = pw.radius[i];
      const alpha = Math.pow(t, 1.15) * 0.64 * lwGain;
      pushInstance(
        pw.x[i],
        pw.y[i],
        rad * 2.04,
        rad * 2.04,
        simTime * 0.45 + i,
        VFX_SHAPE_PHOTON_WAVE,
        pw.harmonics[i],
        t,
        pw.r[i] * 1.12,
        pw.g[i] * 1.12,
        pw.b[i] * 1.15,
        Math.min(0.88, alpha),
      );
    }
  }

  // 16. Prism Meteors (Solar Crimson->Orange->Amber-Gold / Storm Indigo->Electric-Violet->Sky-Cyan Orbital Pillars!)
  const meteors = vfx.prismMeteors;
  for (let i = 0; i < meteors.count; i++) {
    const prog = meteors.progress[i];
    const x = meteors.x[i];
    const y = meteors.y[i];
    const rad = meteors.radius[i];
    const isStorm = meteors.isStorm[i] !== 0;
    const rim = isStorm ? ltRim : solRim;
    const body = isStorm ? ltP : solP;
    const core = isStorm ? ltC : solC;

    pushInstance(x, y, rad * 2.0, rad * 2.0, 0, SHAPE_RING, isStorm ? 0.045 : -0.22, 0, body[0], body[1], body[2], 0.28 + prog * 0.48);
    const lockDia = rad * 2.0 * (1.0 - prog * 0.86);
    pushInstance(x, y, lockDia, lockDia, simTime * 4 + i, VFX_SHAPE_HEX_RING, 0.11, prog * 0.55, core[0], core[1], core[2], 0.42 + prog * 0.42);

    const fallHeight = (1.0 - prog) * 520;
    const my = y - fallHeight;
    const pillarLen = 190 + prog * 140;
    const pillarW = (18 + prog * 22) * (isStorm ? 1.22 : 1.0);
    // 3-band orbital drop pillar: translucent outer aura -> vibrant body -> luminous tinted core (NO white slab!)
    pushInstance(x, my - pillarLen * 0.45, pillarLen + 20, pillarW * 1.68, Math.PI * 0.5, SHAPE_BEAM, isStorm ? 3.0 : 1.0, 0, rim[0], rim[1], rim[2], 0.36);
    pushInstance(x, my - pillarLen * 0.45, pillarLen, pillarW, Math.PI * 0.5, SHAPE_BEAM, isStorm ? 3.0 : 1.0, 0, body[0] * 1.15, body[1] * 1.15, body[2] * 1.18, 0.8);
    pushInstance(x, my - pillarLen * 0.45, pillarLen * 0.86, pillarW * 0.36, Math.PI * 0.5, SHAPE_BEAM, 0, 0, core[0] * 1.15, core[1] * 1.15, core[2] * 1.15, 0.86);
    pushInstance(x, my, 42 + prog * 26, 42 + prog * 26, simTime * 10 + i, VFX_SHAPE_STARBURST, 1.2, 0.3, core[0], core[1], core[2], 0.86);
  }

  // 17. Resonance Rings / Aegis Pulse & Aegis Citadel (Precision Hexagonal Honeycomb Forcefield!) / Harmonic Tide
  const rr = vfx.resonanceRings;
  for (let i = 0; i < rr.count; i++) {
    const t = rr.life[i] / rr.maxLife[i];
    const rad = rr.radius[i];
    const ringKind = rr.ringKind[i]; // 0=resonanceRing, 1=aegisPulse, 2=fusionAegisCitadel
    const isTide = rr.isHarmonicTide[i] !== 0;

    if (ringKind >= 1) {
      // Sacred Aegis Honeycomb Forcefield: crisp emerald-gold wireframe pattern with translucent interior!
      pushInstance(rr.x[i], rr.y[i], rad * 2.06, rad * 2.06, simTime * 0.6 + i, VFX_SHAPE_HONEYCOMB_RING, ringKind === 2 ? 0.26 : 0.2, t * 0.45, aeP[0], aeP[1], aeP[2], t * 0.72);
      pushInstance(rr.x[i], rr.y[i], rad * 2.0, rad * 2.0, -simTime * 0.9, SHAPE_RING, 0.044, 0, aeC[0], aeC[1], aeC[2], t * 0.74);
      pushInstance(rr.x[i], rr.y[i], rad * 1.72, rad * 1.72, simTime * 1.2, SHAPE_HALO, 0, 0, aeRim[0], aeRim[1], aeRim[2], t * 0.46);
    } else if (isTide) {
      // Harmonic Tide Fusion: translucent jewel wave + crisp snowflake hex contour
      pushInstance(rr.x[i], rr.y[i], rad * 2.04, rad * 2.04, simTime * 1.1 + i, VFX_SHAPE_PHOTON_WAVE, 4.5, t, frP[0] * 1.12, frP[1] * 1.12, frP[2] * 1.16, t * 0.66);
      pushInstance(rr.x[i], rr.y[i], rad * 1.96, rad * 1.96, -simTime * 0.7, VFX_SHAPE_HEX_RING, 0.095, 0.18, frC[0], frC[1], frC[2], t * 0.68);
    } else {
      // Standard Resonance Ring: translucent harmonic wave + crisp golden clock edge
      pushInstance(rr.x[i], rr.y[i], rad * 2.04, rad * 2.04, simTime * 1.1 + i, VFX_SHAPE_PHOTON_WAVE, 3.2, t, chP[0] * 1.12, chP[1] * 1.12, chP[2] * 1.16, t * 0.64);
      pushInstance(rr.x[i], rr.y[i], rad * 1.94, rad * 1.94, -simTime * 0.5, SHAPE_RING, -0.5, 0, chC[0], chC[1], chC[2], t * 0.66);
    }
  }

  // 18. Spectrum Cannon Beams (Artistic Thin-Film Spectral Rainbow Dispersion Ribbon + Flowing Cyan-Gold Core!)
  const spec = vfx.spectrumBeams;
  for (let i = 0; i < spec.count; i++) {
    const t = spec.life[i] / spec.maxLife[i];
    const x1 = spec.x1[i];
    const y1 = spec.y1[i];
    const x2 = spec.x2[i];
    const y2 = spec.y2[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) continue;
    const ang = Math.atan2(dy, dx);
    const nx = -dy / dist;
    const ny = dx / dist;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const w = spec.width[i] * (0.38 + 0.62 * t);
    const offset = w * 0.36;

    // Dual neon prism flanking rails (translucent watercolor silk!)
    pushInstance(mx + nx * offset, my + ny * offset, dist + 16, w * 1.02, ang, SHAPE_BEAM, 2.0, 0, prRim[0], prRim[1] + 0.22, prRim[2], t * 0.5);
    pushInstance(mx - nx * offset, my - ny * offset, dist + 16, w * 1.02, ang, SHAPE_BEAM, 2.0, 0, SPECTRUM_TRIAD.c[0], SPECTRUM_TRIAD.c[1], SPECTRUM_TRIAD.c[2], t * 0.5);
    // Central full-spectrum thin-film interference energy ribbon (param = 2.4 triggers rich prismatic edges!)
    pushInstance(mx, my, dist + 12, w * 1.42, ang, SHAPE_BEAM, 2.4, 0, prP[0] * 1.12, prP[1] * 1.12, prP[2] * 1.14, t * 0.76);
    // Luminous flowing cyan-gold spine (zero dead white!)
    pushInstance(mx, my, dist + 4, w * 0.42, ang, SHAPE_BEAM, 1.0, 0, prC[0] * 1.12, prC[1] * 1.12, prC[2] * 1.12, t * 0.82);
    pushInstance(x1, y1, w * 2.4, w * 2.4, simTime * 9 + i, VFX_SHAPE_STARBURST, 1.25, 0.35, prC[0], prC[1], prC[2], t * 0.84);
  }

  // 19. Aurora Ribbon (Iridescent Flowing Spectral Silk Ribbon with Prism Dispersion Edges!)
  const an = vfx.auroraNodes;
  for (let i = 0; i < an.count; i++) {
    const t = an.life[i] / an.maxLife[i];
    const x = an.x[i];
    const y = an.y[i];
    const rad = an.radius[i] * (0.62 + 0.38 * t);
    const col = sampleTriadColor(SPECTRUM_TRIAD, an.hue[i]);
    const r = col[0];
    const g = col[1];
    const b = col[2];

    pushInstance(x, y, rad * 1.12, rad * 1.12, simTime * 2.5 + i, SHAPE_DIAMOND, 0, 0, r * 1.08, g * 1.08, b * 1.12, t * 0.4);
    if (i > 0) {
      const px = an.x[i - 1];
      const py = an.y[i - 1];
      const dx = x - px;
      const dy = y - py;
      const dSq = dx * dx + dy * dy;
      if (dSq > 16 && dSq < 110 * 110) {
        const dist = Math.sqrt(dSq);
        const ang = Math.atan2(dy, dx);
        // Spectral rainbow-edged aurora silk ribbon (translucent jewel ribbon!)
        pushInstance((x + px) * 0.5, (y + py) * 0.5, dist + 14, rad * 0.92, ang, SHAPE_BEAM, 2.0, 0, r * 1.12, g * 1.12, b * 1.14, t * 0.58);
        pushInstance(
          (x + px) * 0.5,
          (y + py) * 0.5,
          dist + 6,
          rad * 0.26,
          ang,
          SHAPE_BEAM,
          0,
          0,
          Math.min(1.15, r * 0.6 + prC[0] * 0.45),
          Math.min(1.15, g * 0.6 + prC[1] * 0.45),
          Math.min(1.15, b * 0.6 + prC[2] * 0.45),
          t * 0.68,
        );
      }
    }
  }
}

// ==================== Canvas2D Fallback Renderer (Full Visual Parity) ====================

function rgbStr(r: number, g: number, b: number, a: number): string {
  const rr = Math.max(0, Math.min(255, (r * 255) | 0));
  const gg = Math.max(0, Math.min(255, (g * 255) | 0));
  const bb = Math.max(0, Math.min(255, (b * 255) | 0));
  const aa = Math.max(0, Math.min(1, a));
  return `rgba(${rr},${gg},${bb},${aa.toFixed(3)})`;
}

function drawHexagonPath(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rot: number): void {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = rot + (k / 6) * Math.PI * 2;
    const hx = x + Math.cos(a) * radius;
    const hy = y + Math.sin(a) * radius;
    if (k === 0) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.closePath();
}

function drawStarburstPath(ctx: CanvasRenderingContext2D, x: number, y: number, outerR: number, rot: number): void {
  const innerR = outerR * 0.18;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const r = (k & 1) === 0 ? outerR : innerR;
    const a = rot + (k * Math.PI) / 4;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Canvas2D fallback renderer for all 10 VFX systems.
 * Expects `ctx` to already be transformed into world-space coordinates.
 */
export function renderVfxCanvas2D(
  ctx: CanvasRenderingContext2D,
  vfx: VfxSystemManager,
  _theme: ThemePalette,
  simTime: number,
  vfxOpacity = 1.0,
  lightWaveStrength = 1.0,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.max(0.15, Math.min(1.0, vfxOpacity));

  // 1. Plasma Wake (translucent L3 molten fill, crisp ember rim!)
  const wake = vfx.plasmaWake;
  for (let i = 0; i < wake.count; i++) {
    const t = wake.life[i] / wake.maxLife[i];
    const rad = wake.radius[i] * (0.65 + 0.35 * t);
    const hot = wake.heat[i] > 0.5;
    ctx.fillStyle = rgbStr(1.0, hot ? 0.36 : 0.62, hot ? 0.48 : 0.16, t * 0.22);
    ctx.beginPath();
    ctx.arc(wake.x[i], wake.y[i], rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgbStr(1.0, 0.85, 0.38, t * 0.62);
    ctx.lineWidth = 2.0;
    ctx.stroke();
  }

  // 2. Frost Novas & Chilled Marks
  const novas = vfx.frostNovas;
  for (let i = 0; i < novas.count; i++) {
    const t = novas.life[i] / novas.maxLife[i];
    ctx.strokeStyle = rgbStr(0.42, 0.95, 1.0, t * 0.92);
    ctx.lineWidth = 5.5;
    drawHexagonPath(ctx, novas.x[i], novas.y[i], novas.radius[i], novas.rot[i]);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(0.76, 0.98, 1.0, t * 0.52);
    ctx.lineWidth = 2.5;
    drawHexagonPath(ctx, novas.x[i], novas.y[i], novas.radius[i] * 0.84, -novas.rot[i] + 0.52);
    ctx.stroke();
  }

  const fMarks = vfx.frostMarks;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < fMarks.count; i++) {
    ctx.strokeStyle = rgbStr(0.45, 0.96, 1.0, fMarks.alpha[i] * 0.72);
    drawHexagonPath(ctx, fMarks.x[i], fMarks.y[i], fMarks.size[i] * 0.75, fMarks.rot[i] + simTime);
    ctx.stroke();
  }

  // 3. Singularity Black Holes
  const sing = vfx.singularities;
  for (let i = 0; i < sing.count; i++) {
    const x = sing.x[i];
    const y = sing.y[i];
    const rad = sing.radius[i];
    const coreR = sing.coreRadius[i];

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(8, 3, 18, 0.92)';
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = rgbStr(0.74, 0.36, 1.0, 0.62);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, rad * 0.58, sing.spinAngle[i], sing.spinAngle[i] + Math.PI * 1.4);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(0.95, 0.78, 1.0, 0.92);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, coreR * 1.12, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Contagion Link Beams (Vivid Magenta-Violet #ff38c8)
  const links = vfx.contagionLinks;
  const inf = ELEMENTAL_PALETTES.contagion.primary;
  for (let i = 0; i < links.count; i++) {
    const t = links.life[i] / links.maxLife[i];
    ctx.strokeStyle = rgbStr(inf[0], inf[1], inf[2], t * 0.78);
    ctx.lineWidth = 4.5 * t;
    ctx.beginPath();
    ctx.moveTo(links.x1[i], links.y1[i]);
    ctx.lineTo(links.x2[i], links.y2[i]);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(1.0, 0.9, 1.0, t * 0.92);
    ctx.lineWidth = 1.6 * t;
    ctx.stroke();
  }

  // 5. Orbital Sweeping Lasers
  const lasers = vfx.orbitalLasers;
  for (let i = 0; i < lasers.count; i++) {
    const t = lasers.life[i] / lasers.maxLife[i];
    const fade = t < 0.18 ? t / 0.18 : t > 0.88 ? (1 - t) / 0.12 : 1.0;
    const x1 = lasers.originX[i];
    const y1 = lasers.originY[i];
    const x2 = x1 + Math.cos(lasers.angle[i]) * lasers.length[i];
    const y2 = y1 + Math.sin(lasers.angle[i]) * lasers.length[i];
    const w = lasers.width[i] * fade;

    ctx.lineCap = 'round';
    ctx.strokeStyle = rgbStr(lasers.r[i], lasers.g[i], lasers.b[i], 0.22 * fade);
    ctx.lineWidth = w * 1.85;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(lasers.r[i], lasers.g[i], lasers.b[i], 0.82 * fade);
    ctx.lineWidth = w * 0.88;
    ctx.stroke();

    ctx.strokeStyle = rgbStr(
      Math.min(1, lasers.r[i] * 0.55 + 0.45),
      Math.min(1, lasers.g[i] * 0.55 + 0.42),
      Math.min(1, lasers.b[i] * 0.55 + 0.3),
      0.92 * fade,
    );
    ctx.lineWidth = Math.max(2, w * 0.32);
    ctx.stroke();
  }

  // 6. Homing Prism Missiles & Trails
  const ms = vfx.homingMissiles;
  for (let i = 0; i < ms.count; i++) {
    const tCount = ms.trailCount[i];
    const head = ms.trailHead[i];
    const base = i * MISSILE_TRAIL_LEN;
    if (tCount > 1) {
      ctx.strokeStyle = rgbStr(ms.r[i], ms.g[i], ms.b[i], 0.72);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ms.x[i], ms.y[i]);
      for (let step = 0; step < tCount; step++) {
        const slot = (head - step + MISSILE_TRAIL_LEN) % MISSILE_TRAIL_LEN;
        ctx.lineTo(ms.trailX[base + slot], ms.trailY[base + slot]);
      }
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(ms.x[i], ms.y[i]);
    ctx.rotate(ms.angle[i]);
    ctx.fillStyle = rgbStr(ms.r[i], ms.g[i], ms.b[i], 0.98);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-9, 0);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 7. Wingman Drones & Beams
  const dBeams = vfx.droneBeams;
  for (let i = 0; i < dBeams.count; i++) {
    const t = dBeams.life[i] / dBeams.maxLife[i];
    ctx.strokeStyle = rgbStr(0.32, 0.98, 0.88, t * 0.9);
    ctx.lineWidth = dBeams.width[i] * t;
    ctx.beginPath();
    ctx.moveTo(dBeams.x1[i], dBeams.y1[i]);
    ctx.lineTo(dBeams.x2[i], dBeams.y2[i]);
    ctx.stroke();
  }

  const drones = vfx.wingmanDrones;
  for (let i = 0; i < drones.count; i++) {
    ctx.save();
    ctx.translate(drones.x[i], drones.y[i]);
    ctx.rotate(drones.aimAngle[i]);
    ctx.fillStyle = 'rgba(72, 245, 224, 0.92)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, 7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-8, -7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 8. Supernova Crescent Slashes
  const cr = vfx.crescents;
  for (let i = 0; i < cr.count; i++) {
    const t = cr.life[i] / cr.maxLife[i];
    ctx.save();
    ctx.translate(cr.x[i], cr.y[i]);
    ctx.rotate(cr.angle[i]);
    ctx.strokeStyle = rgbStr(cr.r[i], cr.g[i], cr.b[i], t * 0.92);
    ctx.lineWidth = Math.max(4, cr.radius[i] * 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, cr.radius[i], -cr.arcWidth[i] * 0.5, cr.arcWidth[i] * 0.5);
    ctx.stroke();

    ctx.strokeStyle = cr.isSolar[i] ? rgbStr(1.0, 0.88, 0.4, t * 0.92) : rgbStr(1.0, 0.66, 0.85, t * 0.92);
    ctx.lineWidth = Math.max(2, cr.radius[i] * 0.055);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Chain Lightning Arcs & Crackling Nodes (Indigo -> Electric Violet -> Sky Cyan)
  const segs = vfx.lightningSegments;
  for (let i = 0; i < segs.count; i++) {
    const t = segs.life[i] / segs.maxLife[i];
    ctx.strokeStyle = rgbStr(0.42, 0.47, 1.0, t * 0.84);
    ctx.lineWidth = segs.width[i] * 1.45 * t;
    ctx.beginPath();
    ctx.moveTo(segs.x1[i], segs.y1[i]);
    ctx.lineTo(segs.x2[i], segs.y2[i]);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(0.66, 0.94, 1.0, t * 0.96);
    ctx.lineWidth = Math.max(1.5, segs.width[i] * 0.45 * t);
    ctx.stroke();
  }

  const lNodes = vfx.lightningNodes;
  for (let i = 0; i < lNodes.count; i++) {
    const t = lNodes.life[i] / lNodes.maxLife[i];
    ctx.fillStyle = rgbStr(lNodes.r[i], lNodes.g[i], lNodes.b[i], t * 0.85);
    drawStarburstPath(ctx, lNodes.x[i], lNodes.y[i], lNodes.radius[i], simTime * 10 + i);
    ctx.fill();
  }

  // 10. Crit Starburst Flares
  const sb = vfx.starbursts;
  for (let i = 0; i < sb.count; i++) {
    const t = sb.life[i] / sb.maxLife[i];
    ctx.fillStyle = rgbStr(sb.r[i], sb.g[i], sb.b[i], t * 0.92);
    drawStarburstPath(ctx, sb.x[i], sb.y[i], sb.scale[i], sb.rot[i]);
    ctx.fill();

    ctx.fillStyle = rgbStr(1.0, 0.98, 0.9, t * 0.85);
    drawStarburstPath(ctx, sb.x[i], sb.y[i], sb.scale[i] * 0.56, -sb.rot[i] + Math.PI * 0.25);
    ctx.fill();
  }

  // 11. Quantum Prism Boomerangs + Emerald-Mint Ribbons
  const bm = vfx.boomerangs;
  const cBlP = ELEMENTAL_PALETTES.blade.primary;
  for (let i = 0; i < bm.count; i++) {
    const tCount = bm.trailCount[i];
    const head = bm.trailHead[i];
    const base = i * BOOMERANG_TRAIL_LEN;
    if (tCount > 1) {
      ctx.strokeStyle = rgbStr(cBlP[0], cBlP[1], cBlP[2], 0.68);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bm.x[i], bm.y[i]);
      for (let step = 0; step < tCount; step++) {
        const slot = (head - step + BOOMERANG_TRAIL_LEN) % BOOMERANG_TRAIL_LEN;
        ctx.lineTo(bm.trailX[base + slot], bm.trailY[base + slot]);
      }
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(bm.x[i], bm.y[i]);
    ctx.rotate(bm.spin[i]);
    const r = bm.radius[i];
    ctx.strokeStyle = rgbStr(cBlP[0], cBlP[1], cBlP[2], 0.95);
    ctx.fillStyle = rgbStr(cBlP[0], cBlP[1], cBlP[2], 0.34);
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
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 12. Star-Abyss Mortar Zones & Shells
  const mZones = vfx.mortarZones;
  const cSolP = ELEMENTAL_PALETTES.solar.primary;
  const cSolS = ELEMENTAL_PALETTES.solar.secondary;
  const cChP = ELEMENTAL_PALETTES.chrono.primary;
  for (let i = 0; i < mZones.count; i++) {
    const t = mZones.life[i] / mZones.maxLife[i];
    const isChrono = mZones.isChrono[i] !== 0;
    ctx.strokeStyle = isChrono ? rgbStr(cChP[0], cChP[1], cChP[2], t * 0.72) : rgbStr(cSolS[0], cSolS[1], cSolS[2], t * 0.72);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(mZones.x[i], mZones.y[i], mZones.radius[i], 0, Math.PI * 2);
    ctx.stroke();
  }

  const mShells = vfx.mortarShells;
  for (let i = 0; i < mShells.count; i++) {
    const prog = mShells.progress[i];
    ctx.strokeStyle = rgbStr(cSolP[0], cSolP[1], cSolP[2], 0.28 + prog * 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mShells.targetX[i], mShells.targetY[i], mShells.blastRadius[i], 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,224,130,0.96)';
    ctx.beginPath();
    ctx.arc(mShells.x[i], mShells.y[i], 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 13. Mirror Turrets & Refracted Laser Lattice
  const mBeams = vfx.mirrorBeams;
  for (let i = 0; i < mBeams.count; i++) {
    const t = mBeams.life[i] / mBeams.maxLife[i];
    ctx.strokeStyle = rgbStr(mBeams.r[i], mBeams.g[i], mBeams.b[i], t * 0.88);
    ctx.lineWidth = mBeams.width[i] * t;
    ctx.beginPath();
    ctx.moveTo(mBeams.x1[i], mBeams.y1[i]);
    ctx.lineTo(mBeams.x2[i], mBeams.y2[i]);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(0.96, 1.0, 1.0, t * 0.95);
    ctx.lineWidth = Math.max(1.5, mBeams.width[i] * 0.34 * t);
    ctx.stroke();
  }

  const turrets = vfx.mirrorTurrets;
  for (let i = 0; i < turrets.count; i++) {
    ctx.save();
    ctx.translate(turrets.x[i], turrets.y[i]);
    ctx.rotate(turrets.angle[i]);
    ctx.strokeStyle = rgbStr(cBlP[0], cBlP[1], cBlP[2], 0.95);
    ctx.fillStyle = rgbStr(cBlP[0], cBlP[1], cBlP[2], 0.34);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-14, 0);
    ctx.lineTo(0, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 14. Chrono Novas (Golden Clock-Dial Ticks + Celestial Sky-Blue)
  const cNovas = vfx.chronoNovas;
  const cChC = ELEMENTAL_PALETTES.chrono.core;
  for (let i = 0; i < cNovas.count; i++) {
    const t = cNovas.life[i] / cNovas.maxLife[i];
    const rad = cNovas.radius[i];
    ctx.strokeStyle = rgbStr(cChP[0], cChP[1], cChP[2], t * 0.92);
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(cNovas.x[i], cNovas.y[i], rad, 0, Math.PI * 2);
    ctx.stroke();

    // 12 golden clock-dial tick marks
    ctx.strokeStyle = rgbStr(cChC[0], cChC[1], cChC[2], t * 0.85);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = cNovas.rot[i] * 0.35 + (k / 12) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.moveTo(cNovas.x[i] + ca * rad * 0.84, cNovas.y[i] + sa * rad * 0.84);
      ctx.lineTo(cNovas.x[i] + ca * rad * 0.98, cNovas.y[i] + sa * rad * 0.98);
    }
    ctx.stroke();
  }

  // 15. Expanding Functional Multi-Harmonic Optical Photon Wavefronts
  if (lightWaveStrength > 0.01) {
    const pw = vfx.photonWaves;
    const lwGain = Math.min(1.2, lightWaveStrength);
    for (let i = 0; i < pw.count; i++) {
      const t = pw.life[i] / pw.maxLife[i];
      const rad = pw.radius[i];
      const a = Math.min(0.85, t * 0.62 * lwGain);
      ctx.strokeStyle = rgbStr(pw.r[i], pw.g[i], pw.b[i], a);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(pw.x[i], pw.y[i], rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgbStr(cChC[0], cChC[1], cChC[2], a * 0.58);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pw.x[i], pw.y[i], rad * 0.84, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 16. Prism Meteors (Solar Crimson-Orange-Gold / Storm Indigo-Violet-Cyan)
  const cLtP = ELEMENTAL_PALETTES.lightning.primary;
  const meteors = vfx.prismMeteors;
  for (let i = 0; i < meteors.count; i++) {
    const prog = meteors.progress[i];
    const x = meteors.x[i];
    const y = meteors.y[i];
    const rad = meteors.radius[i];
    const isStorm = meteors.isStorm[i] !== 0;
    ctx.strokeStyle = isStorm ? rgbStr(cLtP[0], cLtP[1], cLtP[2], 0.35 + prog * 0.55) : rgbStr(cSolP[0], cSolP[1], cSolP[2], 0.35 + prog * 0.55);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();

    const my = y - (1.0 - prog) * 480;
    ctx.strokeStyle = isStorm ? rgbStr(cLtP[0], cLtP[1], cLtP[2], 0.92) : rgbStr(cSolP[0], cSolP[1], cSolP[2], 0.92);
    ctx.lineWidth = 10 + prog * 10;
    ctx.beginPath();
    ctx.moveTo(x, my - 180);
    ctx.lineTo(x, my);
    ctx.stroke();
  }

  // 17. Resonance Rings / Aegis Hex Honeycomb Forcefield
  const rr = vfx.resonanceRings;
  const cAeP = ELEMENTAL_PALETTES.aegis.primary;
  const cAeC = ELEMENTAL_PALETTES.aegis.core;
  for (let i = 0; i < rr.count; i++) {
    const t = rr.life[i] / rr.maxLife[i];
    if (rr.ringKind[i] >= 1) {
      ctx.strokeStyle = rgbStr(cAeP[0], cAeP[1], cAeP[2], t * 0.72);
      ctx.lineWidth = 4.2;
      drawHexagonPath(ctx, rr.x[i], rr.y[i], rr.radius[i], simTime * 0.6 + i);
      ctx.stroke();
      ctx.strokeStyle = rgbStr(cAeC[0], cAeC[1], cAeC[2], t * 0.64);
      ctx.lineWidth = 1.8;
      drawHexagonPath(ctx, rr.x[i], rr.y[i], rr.radius[i] * 0.86, -simTime * 0.8 + i);
      ctx.stroke();
    } else {
      ctx.strokeStyle = rgbStr(cChP[0], cChP[1], cChP[2], t * 0.72);
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(rr.x[i], rr.y[i], rr.radius[i], 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 18. Spectrum Beams (Dual Rainbow Prism Edges + Flowing Cyan-Gold Core)
  const spec = vfx.spectrumBeams;
  for (let i = 0; i < spec.count; i++) {
    const t = spec.life[i] / spec.maxLife[i];
    ctx.strokeStyle = rgbStr(SPECTRUM_TRIAD.c[0], SPECTRUM_TRIAD.c[1], SPECTRUM_TRIAD.c[2], t * 0.44);
    ctx.lineWidth = spec.width[i] * 1.2 * t;
    ctx.beginPath();
    ctx.moveTo(spec.x1[i], spec.y1[i]);
    ctx.lineTo(spec.x2[i], spec.y2[i]);
    ctx.stroke();
    ctx.strokeStyle = rgbStr(SPECTRUM_TRIAD.a[0], SPECTRUM_TRIAD.a[1], SPECTRUM_TRIAD.a[2], t * 0.72);
    ctx.lineWidth = spec.width[i] * 0.74 * t;
    ctx.stroke();
    ctx.strokeStyle = rgbStr(SPECTRUM_TRIAD.b[0], SPECTRUM_TRIAD.b[1], SPECTRUM_TRIAD.b[2], t * 0.84);
    ctx.lineWidth = Math.max(3, spec.width[i] * 0.32 * t);
    ctx.stroke();
  }

  // 19. Aurora Ribbon (Controlled Cyan / Gold / Magenta Triad)
  const an = vfx.auroraNodes;
  for (let i = 1; i < an.count; i++) {
    const dx = an.x[i] - an.x[i - 1];
    const dy = an.y[i] - an.y[i - 1];
    if (dx * dx + dy * dy > 110 * 110) continue;
    const t = an.life[i] / an.maxLife[i];
    const col = sampleTriadColor(SPECTRUM_TRIAD, an.hue[i]);
    ctx.strokeStyle = rgbStr(col[0], col[1], col[2], t * 0.8);
    ctx.lineWidth = an.radius[i] * 0.55 * t;
    ctx.beginPath();
    ctx.moveTo(an.x[i - 1], an.y[i - 1]);
    ctx.lineTo(an.x[i], an.y[i]);
    ctx.stroke();
  }

  ctx.restore();
}
