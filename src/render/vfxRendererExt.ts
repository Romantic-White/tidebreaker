import { ThemePalette } from '../config/themes.ts';
import { BOOMERANG_TRAIL_LEN, MISSILE_TRAIL_LEN, VfxSystemManager } from '../sim/vfxSystems.ts';

export interface OpticalTriad {
  readonly a: readonly [number, number, number];
  readonly b: readonly [number, number, number];
  readonly c: readonly [number, number, number];
}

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
      return {
        a: [1.0, 0.24, 0.54],
        b: [1.0, 0.82, 0.4],
        c: [1.0, 0.96, 0.98],
      };
    case 'corona':
      return {
        a: [0.37, 0.94, 1.0],
        b: [1.0, 0.47, 0.25],
        c: [0.96, 0.99, 1.0],
      };
    case 'umbra':
      return {
        a: [1.0, 0.745, 0.26],
        b: [1.0, 0.98, 0.94],
        c: [1.0, 0.415, 0.15],
      };
    case 'fibre':
    default:
      return {
        a: [0.125, 0.89, 0.815],
        b: [0.85, 1.0, 0.28],
        c: [1.0, 0.18, 0.52],
      };
  }
}

export function sampleTriadColor(
  triad: OpticalTriad,
  phase01: number,
): readonly [number, number, number] {
  const t = ((phase01 % 1) + 1) % 1;
  if (t < 0.5) {
    const f = t * 2.0;
    return [
      triad.a[0] + (triad.b[0] - triad.a[0]) * f,
      triad.a[1] + (triad.b[1] - triad.a[1]) * f,
      triad.a[2] + (triad.b[2] - triad.a[2]) * f,
    ];
  }
  const f = (t - 0.5) * 2.0;
  return [
    triad.b[0] + (triad.c[0] - triad.b[0]) * f,
    triad.b[1] + (triad.c[1] - triad.b[1]) * f,
    triad.b[2] + (triad.c[2] - triad.b[2]) * f,
  ];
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
const SHAPE_ORB = 10.0;
const SHAPE_PLUME = 12.0;
const SHAPE_HALO = 13.0;

// Extended WebGL2 INST_FRAG shape IDs (14..16 + 26..27) — see VFX_EXTRA_SDF_GLSL below
export const VFX_SHAPE_HEX_RING = 14.0;
export const VFX_SHAPE_CRESCENT = 15.0;
export const VFX_SHAPE_STARBURST = 16.0;
export const VFX_SHAPE_BOOMERANG = 26.0;
export const VFX_SHAPE_PHOTON_WAVE = 27.0;

/**
 * Drop-in GLSL snippet to append right after the `// 13:` block in `INST_FRAG` inside `src/render/webglRenderer.ts`.
 * Wrap existing shape 13 in `if (shape < 13.5) { ... return; }`, then paste this constant verbatim:
 */
export const VFX_EXTRA_SDF_GLSL = `
  if (shape < 14.5) {
    // 14: Crisp HDR Geometric Hexagonal Frost Ring + Diamond Corner Ice Glints
    vec2 a = abs(v_uv);
    float hex = max(a.x * 0.8660254 + a.y * 0.5, a.y) / 0.96;
    if (hex > 1.02) discard;
    float thick = clamp(param, 0.04, 0.36);
    float inner = 1.0 - thick;
    float band = smoothstep(inner - 0.045, inner + 0.015, hex) * smoothstep(1.0, 0.935, hex);
    float ridge = smoothstep(inner + thick * 0.25, inner + thick * 0.58, hex) * smoothstep(1.0, inner + thick * 0.72, hex);
    float innerEcho = smoothstep(inner - 0.16, inner - 0.11, hex) * (1.0 - smoothstep(inner - 0.08, inner - 0.04, hex)) * 0.52;
    float ang = atan(v_uv.y, v_uv.x);
    float vertexGlow = pow(max(0.0, cos(ang * 6.0)), 8.0) * band;
    float alpha = v_color.a * clamp(band + innerEcho, 0.0, 1.0);
    if (alpha < 0.01) discard;
    vec3 prismRim = mix(v_color.rgb, vec3(0.72, 0.52, 1.0), innerEcho * 0.6);
    vec3 c = prismRim * (1.35 + band * 0.55) + vec3(0.85, 0.98, 1.0) * (ridge * 0.95 + vertexGlow * 1.45 + flash * 0.65);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape < 15.5) {
    // 15: 3-Layer HDR Sweeping Luminous Crescent Energy Blade (+X leading edge + spectral trailing rim)
    float r = length(v_uv);
    if (r > 1.0) discard;
    float innerR = length(v_uv + vec2(0.34, 0.0));
    float arcMask = smoothstep(1.0, 0.88, r) * smoothstep(0.66, 0.83, innerR);
    float forwardFade = smoothstep(-0.36, 0.36, v_uv.x);
    float blade = arcMask * forwardFade;
    if (blade < 0.015) discard;
    float leadingCore = smoothstep(0.8, 0.94, r) * smoothstep(1.0, 0.91, r) * smoothstep(-0.08, 0.58, v_uv.x);
    float trailEdge = smoothstep(0.66, 0.76, innerR) * (1.0 - smoothstep(0.78, 0.88, innerR)) * forwardFade;
    vec3 prismEdge = vec3(v_color.r * 1.15, v_color.g * 0.72, min(1.0, v_color.b + 0.45));
    vec3 c = v_color.rgb * (1.42 + blade * 0.65) + prismEdge * (trailEdge * 0.9) + vec3(1.0, 0.98, 0.94) * (leadingCore * 2.15);
    fragColor = vec4(c, v_color.a * clamp(blade * 1.2, 0.0, 1.0));
    return;
  }

  // 16: Supercharged 8-Ray Incandescent Starburst Flare + Curated Single-Tone Diffraction Ring (ZERO generic rainbow!)
  vec2 sbA = abs(v_uv);
  float sbR = length(v_uv);
  if (sbR > 1.0) discard;
  float sbSharp = param > 0.01 ? param : 1.0;
  // 4 razor-sharp cardinal needle rays
  float sbCross = max(
    smoothstep(0.11 / sbSharp, 0.0, sbA.y) * pow(max(0.0, 1.0 - sbA.x), 1.65),
    smoothstep(0.11 / sbSharp, 0.0, sbA.x) * pow(max(0.0, 1.0 - sbA.y), 1.65)
  );
  // 4 blazing 45-degree diagonal diffraction rays
  vec2 sbDiag = abs(vec2(v_uv.x + v_uv.y, v_uv.x - v_uv.y) * 0.70710678);
  float sbDiagRay = max(
    smoothstep(0.082 / sbSharp, 0.0, sbDiag.y) * pow(max(0.0, 1.0 - sbDiag.x * 1.22), 1.85),
    smoothstep(0.082 / sbSharp, 0.0, sbDiag.x) * pow(max(0.0, 1.0 - sbDiag.y * 1.22), 1.85)
  ) * 0.88;
  // Crisp concentric diffraction halo tinted strictly in the skill/theme's own color + white-hot inner crest
  float sbHaloInner = exp(-pow((sbR - 0.56) / 0.045, 2.0));
  float sbHaloOuter = exp(-pow((sbR - 0.65) / 0.048, 2.0));
  vec3 sbDiffraction = v_color.rgb * (sbHaloOuter * 0.95) + mix(v_color.rgb, vec3(1.0, 0.98, 0.94), 0.72) * (sbHaloInner * 0.72);
  float sbDiamond = smoothstep(0.34, 0.04, sbA.x + sbA.y);
  float sbCore = pow(max(0.0, 1.0 - sbR * 2.1), 1.9);
  float sbInt = clamp(sbCross + sbDiagRay + sbCore * 1.4 + sbDiamond * 0.65 + (sbHaloInner + sbHaloOuter) * 0.35, 0.0, 1.5);
  if (sbInt < 0.015) discard;
  vec3 sbCol = v_color.rgb * (1.55 + sbCross * 0.92 + sbDiagRay * 0.82)
             + sbDiffraction
             + vec3(1.0, 0.99, 0.96) * (sbCore * 2.5 + sbCross * 1.25 + sbDiagRay * 0.65 + sbDiamond * 0.95);
  fragColor = vec4(sbCol, v_color.a * clamp(sbInt, 0.0, 1.0));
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
  theme: ThemePalette,
  simTime: number,
  pushInstance: PushInstanceFn,
  lightWaveStrength = 1.0,
): void {
  // 1. Plasma Wake Nodes & Connecting Molten Ribbons
  const wake = vfx.plasmaWake;
  for (let i = 0; i < wake.count; i++) {
    const t = wake.life[i] / wake.maxLife[i];
    const x = wake.x[i];
    const y = wake.y[i];
    const rad = wake.radius[i] * (0.65 + 0.35 * t);
    const isHot = wake.heat[i] > 0.5;
    const r = 1.0;
    const g = isHot ? 0.36 : 0.62;
    const b = isHot ? 0.52 : 0.16;

    // Tight molten glow pool + crisp outer heat ring (avoid foggy giant orbs)
    pushInstance(x, y, rad * 1.48, rad * 1.48, 0, SHAPE_GLOW, 0, 0, r, g, b, t * 0.22);
    // Spinning ember core crystal
    pushInstance(x, y, rad * 0.85, rad * 0.85, wake.spin[i], SHAPE_DIAMOND, 0, 0, 1.0, 0.88, 0.42, t * 0.72);
    // Crisp outer heat ring
    pushInstance(x, y, rad * 1.45, rad * 1.45, 0, SHAPE_RING, 0.06, 0, r, g * 0.85, b, t * 0.45);

    // Connect consecutive fresh wake nodes into a glowing plasma ribbon
    if (i > 0) {
      const px = wake.x[i - 1];
      const py = wake.y[i - 1];
      const dx = x - px;
      const dy = y - py;
      const dSq = dx * dx + dy * dy;
      if (dSq > 16 && dSq < 92 * 92) {
        const dist = Math.sqrt(dSq);
        const ang = Math.atan2(dy, dx);
        pushInstance(
          (x + px) * 0.5,
          (y + py) * 0.5,
          dist + 12,
          rad * 0.68,
          ang,
          SHAPE_BEAM,
          0,
          0,
          r,
          g,
          b,
          t * 0.46,
        );
      }
    }
  }

  // 2. Frost Novas (Crisp Hexagonal Frost Pulses) + Chilled Enemy Ice Halos
  const novas = vfx.frostNovas;
  for (let i = 0; i < novas.count; i++) {
    const t = novas.life[i] / novas.maxLife[i];
    const x = novas.x[i];
    const y = novas.y[i];
    const rad = novas.radius[i];
    const rot = novas.rot[i];

    // Primary sharp hexagonal frost wave
    pushInstance(x, y, rad * 2.04, rad * 2.04, rot, VFX_SHAPE_HEX_RING, 0.14, 0.35, 0.38, 0.94, 1.0, t * 0.95);
    // Secondary trailing counter-rotated frost hex
    pushInstance(
      x,
      y,
      rad * 1.72,
      rad * 1.72,
      -rot * 0.8 + 0.5236,
      VFX_SHAPE_HEX_RING,
      0.08,
      0.1,
      0.62,
      0.98,
      1.0,
      t * 0.55,
    );
    // Whisper icy center tint (keeps hex rings razor-sharp)
    pushInstance(x, y, rad * 1.05, rad * 1.05, 0, SHAPE_GLOW, 0, 0, 0.28, 0.88, 1.0, t * 0.08);
  }

  const fMarks = vfx.frostMarks;
  for (let i = 0; i < fMarks.count; i++) {
    const sz = fMarks.size[i] * 1.48;
    const a = fMarks.alpha[i];
    pushInstance(
      fMarks.x[i],
      fMarks.y[i],
      sz,
      sz,
      fMarks.rot[i] + simTime * 1.2,
      VFX_SHAPE_HEX_RING,
      0.22,
      0.2,
      0.42,
      0.96,
      1.0,
      a * 0.72,
    );
  }

  // 3. Singularity Black Hole Vortices (Swirling Accretion Disks & Photon Rings)
  const sing = vfx.singularities;
  for (let i = 0; i < sing.count; i++) {
    const lifeFrac = sing.life[i] / sing.maxLife[i];
    const x = sing.x[i];
    const y = sing.y[i];
    const rad = sing.radius[i];
    const coreR = sing.coreRadius[i];
    const spin = sing.spinAngle[i];
    const pulse = 0.88 + 0.12 * Math.sin(simTime * 18.0 + i);
    const collapseWarn = lifeFrac < 0.2 ? 1.0 + (0.2 - lifeFrac) * 2.4 : 1.0;

    // 3-Layer Singularity Black Hole Spectacle: blinding HDR white-violet event horizon + multi-arm swirling accretion arcs
    const isStellar = sing.isStellar[i] !== 0;
    const armR = isStellar ? 1.0 : 0.72;
    const armG = isStellar ? 0.86 : 0.32;
    const armB = isStellar ? 0.42 : 1.0;

    // Outer rotating segmented accretion ring
    pushInstance(x, y, rad * 1.18, rad * 1.18, spin, SHAPE_HALO, 0, 0, armR, armG, armB, 0.68);
    // Mid counter-rotating chromatic plasma accretion arc
    pushInstance(
      x,
      y,
      coreR * 4.4 * pulse,
      coreR * 4.4 * pulse,
      -spin * 1.9,
      SHAPE_HALO,
      0,
      0,
      isStellar ? 1.0 : 0.98,
      isStellar ? 0.64 : 0.36,
      isStellar ? 0.28 : 1.0,
      0.92,
    );
    // Inner blazing HDR photon sphere rim (frames the pitch-black event horizon crisply!)
    pushInstance(
      x,
      y,
      coreR * 2.28 * collapseWarn,
      coreR * 2.28 * collapseWarn,
      0,
      SHAPE_RING,
      0.085,
      0,
      isStellar ? 1.55 : 1.18,
      isStellar ? 1.32 : 0.95,
      isStellar ? 0.95 : 1.65,
      0.98,
    );
    // Harmonic caustic ring
    pushInstance(x, y, coreR * 3.1, coreR * 3.1, spin * 1.4, SHAPE_ORB, 0.35, 0, armR, armG, armB, 0.55);
  }

  // 4. Contagion Link Tethers (Bright Neon Energy Beams Between Infecting & Infected Hosts)
  const links = vfx.contagionLinks;
  const infCol = theme.enemyInfected;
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
    const flicker = 0.78 + 0.22 * Math.sin(simTime * 36.0 + links.pulsePhase[i]);

    // Outer neon contagion glow beam
    pushInstance(mx, my, dist + 8, 12.5 * t, ang, SHAPE_BEAM, 0, 0, infCol[0], infCol[1], infCol[2], t * 0.78 * flicker);
    // Razor-sharp core tether
    pushInstance(mx, my, dist + 4, 4.4 * t, ang, SHAPE_BEAM, 0, 0, 1.0, 0.85, 1.0, t * 0.92);
    // Endpoint energy flare at newly infected target
    pushInstance(x2, y2, 22 * t, 22 * t, 0, SHAPE_GLOW, 0, 0, infCol[0], infCol[1], infCol[2], t * 0.75);
  }

  // 5. Orbital Sweeping High-Energy Lasers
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
    const w = lasers.width[i] * (0.85 + 0.15 * Math.sin(simTime * 42.0 + i)) * fade;
    const mx = ox + cosA * (len * 0.5);
    const my = oy + sinA * (len * 0.5);
    const r = lasers.r[i];
    const g = lasers.g[i];
    const b = lasers.b[i];

    // 3-Layer HDR Orbital Laser: wide prismatic outer sheath + hyper-saturated core + incandescent HDR white spine!
    pushInstance(mx, my, len + 26, w * 2.6, ang, SHAPE_BEAM, 1.0, 0, r * 1.1, g * 1.1, b * 1.15, 0.5 * fade);
    pushInstance(mx, my, len + 12, w * 1.25, ang, SHAPE_BEAM, 1.0, 0, r * 1.45, g * 1.45, b * 1.45, 0.96 * fade);
    pushInstance(mx, my, len, w * 0.48, ang, SHAPE_BEAM, 0, 0, 1.9, 1.85, 1.82, 1.0 * fade);

    // Emitter muzzle ring + glow
    const emitX = ox + cosA * 22;
    const emitY = oy + sinA * 22;
    pushInstance(emitX, emitY, w * 2.4, w * 2.4, 0, SHAPE_GLOW, 0, 0, r, g, b, 0.85 * fade);
    pushInstance(emitX, emitY, w * 1.6, w * 1.6, simTime * 6, VFX_SHAPE_STARBURST, 1.2, 0, 1.0, 0.92, 0.95, 0.85 * fade);

    // Sweeping beam tip scorch starburst
    const tipX = ox + cosA * len;
    const tipY = oy + sinA * len;
    pushInstance(tipX, tipY, w * 2.2, w * 2.2, -simTime * 8, VFX_SHAPE_STARBURST, 1.1, 0, r, g, b, 0.88 * fade);
  }

  // 6. Homing Prism Missiles & Curved Neon Ribbon Trails
  const ms = vfx.homingMissiles;
  for (let i = 0; i < ms.count; i++) {
    const r = ms.r[i];
    const g = ms.g[i];
    const b = ms.b[i];
    const tCount = ms.trailCount[i];
    const head = ms.trailHead[i];
    const base = i * MISSILE_TRAIL_LEN;

    // Ribbon trail segments from newest head backward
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
        // 2-Layer Tapered Glowing Plasma Ribbon (saturated outer sheath + incandescent white thread)
        pushInstance(segMx, segMy, dist + 5, 9.6 * segFrac, segAng, SHAPE_BEAM, 1.0, 0, r * 1.2, g * 1.2, b * 1.2, segFrac * 0.85);
        pushInstance(segMx, segMy, dist + 2, 3.2 * segFrac, segAng, SHAPE_BEAM, 0, 0, 1.5, 1.48, 1.45, segFrac * 0.9);
      }
      prevX = tx;
      prevY = ty;
    }

    // Thruster flame + glowing prism diamond warhead
    const mx = ms.x[i];
    const my = ms.y[i];
    const ang = ms.angle[i];
    pushInstance(
      mx - Math.cos(ang) * 10,
      my - Math.sin(ang) * 10,
      16,
      7.5,
      ang,
      SHAPE_PLUME,
      i * 0.7,
      0,
      r,
      g,
      b,
      0.85,
    );
    pushInstance(mx, my, 22, 12.5, ang, SHAPE_DIAMOND, 0, 0, r, g, b, 1.0);
    pushInstance(mx, my, 24, 24, 0, SHAPE_GLOW, 0, 0, r, g, b, 0.45);
  }

  // 7. Wingman Drones & High-Frequency Lock-on Beams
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

    pushInstance(mx, my, dist + 6, w * 2.1 * t, ang, SHAPE_BEAM, 0, 0, 0.22, 0.96, 0.88, t * 0.85);
    pushInstance(mx, my, dist, w * 0.72 * t, ang, SHAPE_BEAM, 0, 0, 0.92, 1.0, 1.0, t * 0.98);
    pushInstance(x2, y2, 18 * t, 18 * t, 0, SHAPE_GLOW, 0, 0, 0.36, 1.0, 0.92, t * 0.8);
  }

  const drones = vfx.wingmanDrones;
  for (let i = 0; i < drones.count; i++) {
    const x = drones.x[i];
    const y = drones.y[i];
    const ang = drones.aimAngle[i];
    const flash = drones.muzzleFlash[i];

    // Escort ring + sleek geometric dart chassis + bright core crystal
    pushInstance(x, y, 32, 32, simTime * 2.4 + i, SHAPE_HALO, 0, 0, 0.34, 0.95, 0.86, 0.38);
    pushInstance(x, y, 24, 18, ang, SHAPE_DART, 0.9, flash * 0.6, 0.36, 0.96, 0.88, 0.98);
    pushInstance(x, y, 10, 10, ang + simTime * 3, SHAPE_CRYSTAL, 1.0, flash, 0.95, 1.0, 0.82, 0.98);
    if (flash > 0.05) {
      const fx = x + Math.cos(ang) * 14;
      const fy = y + Math.sin(ang) * 14;
      pushInstance(fx, fy, 20 * flash, 20 * flash, 0, SHAPE_GLOW, 0, 0, 0.55, 1.0, 0.95, flash * 0.9);
    }
  }

  // 8. Supernova Crescent Slashes
  const cr = vfx.crescents;
  for (let i = 0; i < cr.count; i++) {
    const t = cr.life[i] / cr.maxLife[i];
    const x = cr.x[i];
    const y = cr.y[i];
    const ang = cr.angle[i];
    const dia = cr.radius[i] * 2.0;
    const r = cr.r[i];
    const g = cr.g[i];
    const b = cr.b[i];

    // Primary luminous crescent energy wave
    pushInstance(x, y, dia, dia, ang, VFX_SHAPE_CRESCENT, 1.0, 0.3, r, g, b, t * 0.96);
    // Trailing afterimage crescent
    const backX = x - Math.cos(ang) * 14;
    const backY = y - Math.sin(ang) * 14;
    pushInstance(backX, backY, dia * 0.86, dia * 0.86, ang, VFX_SHAPE_CRESCENT, 0.85, 0, r * 0.85, g * 0.72, 1.0, t * 0.48);
  }

  // 9. Chain Lightning Jagged Arcs & Crackling Flash Nodes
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

    // 3-Layer High-Voltage Lightning Arc (prism outer aura + hyper-saturated sheath + blazing HDR white core)
    pushInstance(mx, my, dist + 8, w * 2.8 * t, ang, SHAPE_BEAM, 1.0, 0, segs.r[i] * 1.2, segs.g[i] * 1.2, segs.b[i] * 1.35, t * 0.84);
    pushInstance(mx, my, dist + 3, w * 0.95 * t, ang, SHAPE_BEAM, 0, 0, 1.85, 1.95, 2.1, t);
  }

  const lNodes = vfx.lightningNodes;
  for (let i = 0; i < lNodes.count; i++) {
    const t = lNodes.life[i] / lNodes.maxLife[i];
    const rad = lNodes.radius[i] * (0.65 + 0.55 * (1 - t));
    pushInstance(
      lNodes.x[i],
      lNodes.y[i],
      rad * 2.0,
      rad * 2.0,
      simTime * 10 + i,
      VFX_SHAPE_STARBURST,
      1.35,
      0,
      lNodes.r[i],
      lNodes.g[i],
      lNodes.b[i],
      t * 0.92,
    );
    pushInstance(
      lNodes.x[i],
      lNodes.y[i],
      rad * 1.6,
      rad * 1.6,
      0,
      SHAPE_RING,
      0.16,
      0,
      lNodes.r[i],
      lNodes.g[i],
      lNodes.b[i],
      t * 0.65,
    );
  }

  // 10. Crit Starburst Flares
  const sb = vfx.starbursts;
  for (let i = 0; i < sb.count; i++) {
    const t = sb.life[i] / sb.maxLife[i];
    const sc = sb.scale[i];
    const x = sb.x[i];
    const y = sb.y[i];
    const r = sb.r[i];
    const g = sb.g[i];
    const b = sb.b[i];

    // Outer 4-point starburst
    pushInstance(x, y, sc * 2.0, sc * 2.0, sb.rot[i], VFX_SHAPE_STARBURST, 1.15, 0.3, r, g, b, t * 0.98);
    // Counter-rotated inner white-gold cross flare
    pushInstance(
      x,
      y,
      sc * 1.18,
      sc * 1.18,
      -sb.rot[i] + Math.PI * 0.25,
      VFX_SHAPE_STARBURST,
      1.4,
      0.5,
      1.0,
      0.98,
      0.86,
      t * 0.9,
    );
    // Tight starburst core glow
    pushInstance(x, y, sc * 1.05, sc * 1.05, 0, SHAPE_GLOW, 0, 0, r, g, b, t * 0.22);
  }

  // 11. NEW SKILL 1: Quantum Prism Boomerangs + Sweeping Tapered Prism Plasma Ribbons (量子棱刃)
  const bm = vfx.boomerangs;
  for (let i = 0; i < bm.count; i++) {
    const x = bm.x[i];
    const y = bm.y[i];
    const dia = bm.radius[i] * 2.15;

    // Tapered glowing curved plasma ribbon behind the spinning prism blade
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
        pushInstance(mx, my, dist + 6, 13.0 * segFrac, segAng, SHAPE_BEAM, 1.0, 0, 0.26, 1.15, 1.45, segFrac * 0.72);
        pushInstance(mx, my, dist + 2, 4.2 * segFrac, segAng, SHAPE_BEAM, 0, 0, 1.5, 1.7, 1.85, segFrac * 0.86);
      }
      prevX = tx;
      prevY = ty;
    }

    pushInstance(x, y, dia * 1.15, dia * 1.15, 0, SHAPE_GLOW, 0, 0, 0.24, 0.96, 1.2, 0.26);
    pushInstance(x, y, dia, dia, bm.spin[i], VFX_SHAPE_BOOMERANG, 1.0, 0.35, 0.42, 1.35, 1.6, 1.0);
    pushInstance(x, y, dia * 0.78, dia * 0.78, -bm.spin[i] * 1.3, SHAPE_RING, 0.08, 0, 0.88, 1.1, 1.3, 0.65);
  }

  // 12. NEW SKILL 2: Star-Abyss Mortar Shells & Burning Scorch Zones (星渊重炮)
  const mZones = vfx.mortarZones;
  for (let i = 0; i < mZones.count; i++) {
    const t = mZones.life[i] / mZones.maxLife[i];
    const dia = mZones.radius[i] * 2.0;
    const isChrono = mZones.isChrono[i] !== 0;
    const r = isChrono ? 0.55 : 1.0;
    const g = isChrono ? 0.58 : 0.42;
    const b = isChrono ? 1.0 : 0.18;
    pushInstance(mZones.x[i], mZones.y[i], dia, dia, 0, SHAPE_RING, 0.07, 0, r, g, b, t * 0.72);
    pushInstance(
      mZones.x[i],
      mZones.y[i],
      dia * 0.78,
      dia * 0.78,
      simTime * 1.4 + i,
      SHAPE_HALO,
      0,
      0,
      1.0,
      isChrono ? 0.78 : 0.74,
      isChrono ? 1.0 : 0.3,
      t * 0.5,
    );
    pushInstance(mZones.x[i], mZones.y[i], dia * 0.65, dia * 0.65, 0, SHAPE_GLOW, 0, 0, r, g, b, t * 0.18);
  }

  const mShells = vfx.mortarShells;
  for (let i = 0; i < mShells.count; i++) {
    const prog = mShells.progress[i];
    const tx = mShells.targetX[i];
    const ty = mShells.targetY[i];
    const rad = mShells.blastRadius[i];
    const isChrono = mShells.isChrono[i] !== 0;
    const r = isChrono ? 0.58 : 1.0;
    const g = isChrono ? 0.64 : 0.48;
    const b = isChrono ? 1.0 : 0.24;

    // Ground impact preview ring tightening toward detonation
    pushInstance(tx, ty, rad * 2.0, rad * 2.0, 0, SHAPE_RING, 0.04, 0, r, g, b, 0.26 + prog * 0.48);
    pushInstance(tx, ty, rad * 2.0 * (1 - prog * 0.8), rad * 2.0 * (1 - prog * 0.8), simTime * 3, SHAPE_HALO, 0, 0, 1.0, 0.88, 0.48, 0.45 + prog * 0.4);
    // Arcing star-core shell in flight
    pushInstance(mShells.x[i], mShells.y[i], 30, 30, simTime * 9 + i, VFX_SHAPE_STARBURST, 1.1, 0.4, 1.0, 0.92, 0.55, 0.98);
    pushInstance(mShells.x[i], mShells.y[i], 38, 38, 0, SHAPE_GLOW, 0, 0, r, g, b, 0.55);
  }

  // 13. NEW SKILL 3: Mirror Turrets & Refracted Laser Lattice / Fusion Beams (光棱折镜 + 融合激光)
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
    // 3-Layer HDR Refracted Laser / Fusion Beam (prismatic outer sheath + HDR white-hot spine)
    pushInstance(mx, my, dist + 10, w * 2.35 * t, ang, SHAPE_BEAM, 1.0, 0, mBeams.r[i] * 1.3, mBeams.g[i] * 1.3, mBeams.b[i] * 1.35, t * 0.88);
    pushInstance(mx, my, dist + 3, w * 0.78 * t, ang, SHAPE_BEAM, 0, 0, 1.85, 1.92, 2.0, t);
  }

  const turrets = vfx.mirrorTurrets;
  for (let i = 0; i < turrets.count; i++) {
    const x = turrets.x[i];
    const y = turrets.y[i];
    const ang = turrets.angle[i];
    const pFlash = turrets.pulse[i];
    pushInstance(x, y, 42, 42, -ang, SHAPE_HALO, 0, 0, 0.48, 0.88, 1.0, 0.55 + pFlash * 0.35);
    pushInstance(x, y, 24, 24, ang, SHAPE_CRYSTAL, 1.0, pFlash * 0.7, 0.58, 0.94, 1.0, 0.98);
    pushInstance(x, y, 12, 12, -ang * 2, SHAPE_DIAMOND, 0, pFlash, 1.0, 0.98, 0.9, 0.95);
  }

  // 14. NEW SKILL 4: Chrono Nova Time-Dilation Rings (时停脉波)
  const cNovas = vfx.chronoNovas;
  for (let i = 0; i < cNovas.count; i++) {
    const t = cNovas.life[i] / cNovas.maxLife[i];
    const rad = cNovas.radius[i];
    const x = cNovas.x[i];
    const y = cNovas.y[i];
    pushInstance(x, y, rad * 2.02, rad * 2.02, 0, SHAPE_RING, 0.065, 0, 0.52, 0.58, 1.0, t * 0.92);
    pushInstance(x, y, rad * 1.76, rad * 1.76, cNovas.rot[i], SHAPE_HALO, 0, 0, 0.42, 0.92, 1.0, t * 0.72);
    pushInstance(x, y, rad * 1.1, rad * 1.1, -cNovas.rot[i] * 1.5, VFX_SHAPE_HEX_RING, 0.08, 0.2, 0.68, 0.56, 1.0, t * 0.48);
  }

  // 15. Expanding Multi-Harmonic Optical Photon Wavefronts (光子波动环)
  if (lightWaveStrength > 0.01) {
    const pw = vfx.photonWaves;
    const lwGain = Math.min(1.25, lightWaveStrength);
    for (let i = 0; i < pw.count; i++) {
      const t = pw.life[i] / pw.maxLife[i];
      const rad = pw.radius[i];
      const alpha = Math.pow(t, 1.15) * 0.88 * lwGain;
      pushInstance(
        pw.x[i],
        pw.y[i],
        rad * 2.04,
        rad * 2.04,
        simTime * 0.45 + i,
        VFX_SHAPE_PHOTON_WAVE,
        pw.harmonics[i],
        t,
        pw.r[i] * 1.25,
        pw.g[i] * 1.25,
        pw.b[i] * 1.25,
        Math.min(1.0, alpha),
      );
    }
  }

  // 16. MEGA SKILL 1: Prism Meteors (棱镜光雨 — Molten Solar Gold + Scorched Crimson / Storm Electric Cobalt + Arc-Silver!)
  const triad = getThemeOpticalTriad(theme);
  const meteors = vfx.prismMeteors;
  for (let i = 0; i < meteors.count; i++) {
    const prog = meteors.progress[i];
    const x = meteors.x[i];
    const y = meteors.y[i];
    const rad = meteors.radius[i];
    const isStorm = meteors.isStorm[i] !== 0;
    // Elemental Signature: Meteor Storm = Electric Cobalt + Arc-Silver; Prism Meteor = Molten Solar Gold + Scorched Crimson
    const r = isStorm ? 0.3 : 1.0;
    const g = isStorm ? 0.72 : (i & 1) === 0 ? 0.78 : 0.34;
    const b = isStorm ? 1.0 : (i & 1) === 0 ? 0.24 : 0.18;

    // Ground impact ring & tightening inner lock ring
    pushInstance(x, y, rad * 2.0, rad * 2.0, 0, SHAPE_RING, 0.045, 0, r * 1.25, g * 1.2, b * 1.2, 0.3 + prog * 0.58);
    const lockDia = rad * 2.0 * (1.0 - prog * 0.86);
    pushInstance(
      x,
      y,
      lockDia,
      lockDia,
      simTime * 4 + i,
      VFX_SHAPE_HEX_RING,
      0.12,
      prog,
      isStorm ? 0.88 : 1.0,
      isStorm ? 0.96 : 0.94,
      isStorm ? 1.0 : 0.72,
      0.45 + prog * 0.5,
    );

    // Descending orbital solar/cobalt pillar!
    const fallHeight = (1.0 - prog) * 520;
    const my = y - fallHeight;
    const pillarLen = 190 + prog * 140;
    const pillarW = (18 + prog * 22) * (isStorm ? 1.25 : 1.0);
    pushInstance(x, my - pillarLen * 0.45, pillarLen, pillarW, Math.PI * 0.5, SHAPE_BEAM, 1.0, 0, r * 1.45, g * 1.45, b * 1.45, 0.88);
    pushInstance(x, my - pillarLen * 0.45, pillarLen * 0.88, pillarW * 0.42, Math.PI * 0.5, SHAPE_BEAM, 0, 0, 1.95, 1.95, 1.92, 0.98);
    pushInstance(x, my, 42 + prog * 28, 42 + prog * 28, simTime * 10 + i, VFX_SHAPE_STARBURST, 1.2, 0.4, r * 1.3, g * 1.3, b * 1.3, 0.96);
  }

  // 17. MEGA SKILL 2: Resonance Rings (脉冲共鸣环 — Active Theme Primary + Crisp Pearl-White Wavefront)
  const rr = vfx.resonanceRings;
  for (let i = 0; i < rr.count; i++) {
    const t = rr.life[i] / rr.maxLife[i];
    const rad = rr.radius[i];
    const isTide = rr.isHarmonicTide[i] !== 0;
    const r = isTide ? 0.34 : triad.a[0];
    const g = isTide ? 0.72 : triad.a[1];
    const b = isTide ? 1.0 : triad.a[2];
    pushInstance(rr.x[i], rr.y[i], rad * 2.04, rad * 2.04, simTime * 1.1 + i, VFX_SHAPE_PHOTON_WAVE, isTide ? 4.5 : 3.2, t, r * 1.35, g * 1.35, b * 1.38, t * 0.94);
    pushInstance(rr.x[i], rr.y[i], rad * 1.96, rad * 1.96, 0, SHAPE_RING, 0.052, 0, 0.98, 0.99, 1.0, t * 0.72);
  }

  // 18. MEGA SKILL 3: Spectrum Cannon Beams (折射光谱炮 — Active Theme Curated Triad + White-Hot Core!)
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
    const w = spec.width[i] * (0.35 + 0.65 * t);
    const offset = w * 0.38;

    // Theme-curated parallel twin rails (`triad.a` & `triad.b`) + `triad.c` aura + incandescent white-hot core!
    pushInstance(mx + nx * offset, my + ny * offset, dist + 16, w * 1.22, ang, SHAPE_BEAM, 1.0, 0, triad.a[0] * 1.45, triad.a[1] * 1.45, triad.a[2] * 1.45, t * 0.78);
    pushInstance(mx - nx * offset, my - ny * offset, dist + 16, w * 1.22, ang, SHAPE_BEAM, 1.0, 0, triad.b[0] * 1.45, triad.b[1] * 1.45, triad.b[2] * 1.45, t * 0.78);
    pushInstance(mx, my, dist + 12, w * 1.5, ang, SHAPE_BEAM, 1.0, 0, triad.c[0] * 1.25, triad.c[1] * 1.25, triad.c[2] * 1.25, t * 0.72);
    pushInstance(mx, my, dist + 4, w * 0.56, ang, SHAPE_BEAM, 0, 0, 2.0, 2.0, 1.98, t);
    pushInstance(x1, y1, w * 2.8, w * 2.8, simTime * 9 + i, VFX_SHAPE_STARBURST, 1.3, 0.5, triad.b[0] * 1.25, triad.b[1] * 1.25, triad.b[2] * 1.25, t);
  }

  // 19. MEGA SKILL 4: Aurora Ribbon (光子极光带 — Theme-Curated Duotone/Triad Flowing Plasma Ribbon)
  const an = vfx.auroraNodes;
  for (let i = 0; i < an.count; i++) {
    const t = an.life[i] / an.maxLife[i];
    const x = an.x[i];
    const y = an.y[i];
    const rad = an.radius[i] * (0.62 + 0.38 * t);
    const col = sampleTriadColor(triad, an.hue[i]);
    const r = col[0];
    const g = col[1];
    const b = col[2];

    pushInstance(x, y, rad * 1.2, rad * 1.2, simTime * 2.5 + i, SHAPE_DIAMOND, 0, 0, r * 1.25, g * 1.25, b * 1.3, t * 0.62);
    if (i > 0) {
      const px = an.x[i - 1];
      const py = an.y[i - 1];
      const dx = x - px;
      const dy = y - py;
      const dSq = dx * dx + dy * dy;
      if (dSq > 16 && dSq < 110 * 110) {
        const dist = Math.sqrt(dSq);
        const ang = Math.atan2(dy, dx);
        pushInstance((x + px) * 0.5, (y + py) * 0.5, dist + 14, rad * 0.92, ang, SHAPE_BEAM, 1.0, 0, r * 1.32, g * 1.32, b * 1.35, t * 0.78);
        pushInstance((x + px) * 0.5, (y + py) * 0.5, dist + 6, rad * 0.28, ang, SHAPE_BEAM, 0, 0, 1.8, 1.82, 1.85, t * 0.85);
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
  theme: ThemePalette,
  simTime: number,
  vfxOpacity = 1.0,
  lightWaveStrength = 1.0,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.max(0.15, Math.min(1.0, vfxOpacity));

  // 1. Plasma Wake
  const wake = vfx.plasmaWake;
  for (let i = 0; i < wake.count; i++) {
    const t = wake.life[i] / wake.maxLife[i];
    const rad = wake.radius[i] * (0.65 + 0.35 * t);
    const hot = wake.heat[i] > 0.5;
    ctx.fillStyle = rgbStr(1.0, hot ? 0.36 : 0.62, hot ? 0.48 : 0.16, t * 0.35);
    ctx.beginPath();
    ctx.arc(wake.x[i], wake.y[i], rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgbStr(1.0, 0.85, 0.38, t * 0.65);
    ctx.lineWidth = 2.2;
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

  // 4. Contagion Link Beams
  const links = vfx.contagionLinks;
  const inf = theme.enemyInfected;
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
    ctx.strokeStyle = rgbStr(lasers.r[i], lasers.g[i], lasers.b[i], 0.35 * fade);
    ctx.lineWidth = w * 1.85;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(lasers.r[i], lasers.g[i], lasers.b[i], 0.9 * fade);
    ctx.lineWidth = w * 0.88;
    ctx.stroke();

    ctx.strokeStyle = rgbStr(1.0, 0.98, 0.96, 0.96 * fade);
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

    ctx.strokeStyle = rgbStr(1.0, 1.0, 0.95, t * 0.95);
    ctx.lineWidth = Math.max(2, cr.radius[i] * 0.055);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Chain Lightning Arcs & Crackling Nodes
  const segs = vfx.lightningSegments;
  for (let i = 0; i < segs.count; i++) {
    const t = segs.life[i] / segs.maxLife[i];
    ctx.strokeStyle = rgbStr(segs.r[i], segs.g[i], segs.b[i], t * 0.78);
    ctx.lineWidth = segs.width[i] * 1.45 * t;
    ctx.beginPath();
    ctx.moveTo(segs.x1[i], segs.y1[i]);
    ctx.lineTo(segs.x2[i], segs.y2[i]);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(0.95, 0.99, 1.0, t);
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

  // 11. Quantum Prism Boomerangs + Ribbons
  const bm = vfx.boomerangs;
  for (let i = 0; i < bm.count; i++) {
    const tCount = bm.trailCount[i];
    const head = bm.trailHead[i];
    const base = i * BOOMERANG_TRAIL_LEN;
    if (tCount > 1) {
      ctx.strokeStyle = 'rgba(72,248,255,0.65)';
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
    ctx.strokeStyle = 'rgba(72,248,255,0.95)';
    ctx.fillStyle = 'rgba(56,246,255,0.34)';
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
  for (let i = 0; i < mZones.count; i++) {
    const t = mZones.life[i] / mZones.maxLife[i];
    const isChrono = mZones.isChrono[i] !== 0;
    ctx.strokeStyle = isChrono ? rgbStr(0.55, 0.6, 1.0, t * 0.72) : rgbStr(1.0, 0.44, 0.2, t * 0.72);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(mZones.x[i], mZones.y[i], mZones.radius[i], 0, Math.PI * 2);
    ctx.stroke();
  }

  const mShells = vfx.mortarShells;
  for (let i = 0; i < mShells.count; i++) {
    const prog = mShells.progress[i];
    ctx.strokeStyle = rgbStr(1.0, 0.52, 0.24, 0.28 + prog * 0.5);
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
    ctx.strokeStyle = 'rgba(125,228,255,0.95)';
    ctx.fillStyle = 'rgba(86,210,255,0.34)';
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

  // 14. Chrono Novas
  const cNovas = vfx.chronoNovas;
  for (let i = 0; i < cNovas.count; i++) {
    const t = cNovas.life[i] / cNovas.maxLife[i];
    ctx.strokeStyle = rgbStr(0.52, 0.58, 1.0, t * 0.92);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cNovas.x[i], cNovas.y[i], cNovas.radius[i], 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(0.45, 0.94, 1.0, t * 0.68);
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(cNovas.x[i], cNovas.y[i], cNovas.radius[i] * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 15. Expanding Multi-Harmonic Optical Photon Wavefronts
  if (lightWaveStrength > 0.01) {
    const pw = vfx.photonWaves;
    const lwGain = Math.min(1.2, lightWaveStrength);
    for (let i = 0; i < pw.count; i++) {
      const t = pw.life[i] / pw.maxLife[i];
      const rad = pw.radius[i];
      const a = Math.min(1, t * 0.82 * lwGain);
      ctx.strokeStyle = rgbStr(pw.r[i], pw.g[i], pw.b[i], a);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(pw.x[i], pw.y[i], rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgbStr(0.42, 0.96, 1.0, a * 0.52);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pw.x[i], pw.y[i], rad * 0.84, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgbStr(1.0, 0.88, 0.45, a * 0.36);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pw.x[i], pw.y[i], rad * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 16. Prism Meteors (Solar Gold / Electric Cobalt)
  const cTriad = getThemeOpticalTriad(theme);
  const meteors = vfx.prismMeteors;
  for (let i = 0; i < meteors.count; i++) {
    const prog = meteors.progress[i];
    const x = meteors.x[i];
    const y = meteors.y[i];
    const rad = meteors.radius[i];
    const isStorm = meteors.isStorm[i] !== 0;
    ctx.strokeStyle = isStorm ? rgbStr(0.32, 0.76, 1.0, 0.35 + prog * 0.55) : rgbStr(1.0, 0.74, 0.24, 0.35 + prog * 0.55);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();

    const my = y - (1.0 - prog) * 480;
    ctx.strokeStyle = isStorm ? rgbStr(0.45, 0.85, 1.0, 0.92) : rgbStr(1.0, 0.78, 0.26, 0.92);
    ctx.lineWidth = 10 + prog * 10;
    ctx.beginPath();
    ctx.moveTo(x, my - 180);
    ctx.lineTo(x, my);
    ctx.stroke();
  }

  // 17. Resonance Rings (Theme Primary + Pearl White)
  const rr = vfx.resonanceRings;
  for (let i = 0; i < rr.count; i++) {
    const t = rr.life[i] / rr.maxLife[i];
    ctx.strokeStyle = rgbStr(cTriad.a[0], cTriad.a[1], cTriad.a[2], t * 0.92);
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(rr.x[i], rr.y[i], rr.radius[i], 0, Math.PI * 2);
    ctx.stroke();
  }

  // 18. Spectrum Beams (Theme Curated Triad + White Core)
  const spec = vfx.spectrumBeams;
  for (let i = 0; i < spec.count; i++) {
    const t = spec.life[i] / spec.maxLife[i];
    ctx.strokeStyle = rgbStr(cTriad.a[0], cTriad.a[1], cTriad.a[2], t * 0.82);
    ctx.lineWidth = spec.width[i] * t;
    ctx.beginPath();
    ctx.moveTo(spec.x1[i], spec.y1[i]);
    ctx.lineTo(spec.x2[i], spec.y2[i]);
    ctx.stroke();
    ctx.strokeStyle = rgbStr(1.0, 0.99, 0.96, t);
    ctx.lineWidth = Math.max(3, spec.width[i] * 0.35 * t);
    ctx.stroke();
  }

  // 19. Aurora Ribbon (Theme Curated Triad)
  const an = vfx.auroraNodes;
  for (let i = 1; i < an.count; i++) {
    const dx = an.x[i] - an.x[i - 1];
    const dy = an.y[i] - an.y[i - 1];
    if (dx * dx + dy * dy > 110 * 110) continue;
    const t = an.life[i] / an.maxLife[i];
    const col = sampleTriadColor(cTriad, an.hue[i]);
    ctx.strokeStyle = rgbStr(col[0], col[1], col[2], t * 0.8);
    ctx.lineWidth = an.radius[i] * 0.55 * t;
    ctx.beginPath();
    ctx.moveTo(an.x[i - 1], an.y[i - 1]);
    ctx.lineTo(an.x[i], an.y[i]);
    ctx.stroke();
  }

  ctx.restore();
}
