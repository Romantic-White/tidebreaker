import { VisualIntensity } from '../storage/records.ts';
import {
  DEFAULT_VISUAL_SETTINGS,
  sanitizeVisualSettings,
  VISUAL_PRESETS,
  VisualSettings,
} from '../storage/visualSettings.ts';
import { resolveElementalRippleColor } from './vfxRendererExt.ts';

/**
 * AAA Multi-Pass WebGL2 HDR Optical Post-Processing Pipeline for 《棱镜狂潮 · Prism Surge》:
 * - RGBA16F HDR floating-point offscreen FBOs (with seamless RGBA8 fallback)
 * - 4-level Dual-Kawase Bloom pyramid (1/2, 1/4, 1/8, 1/16) with Chroma-Preserving bright-pass
 * - 2-pass Anamorphic Horizontal Prism Flare Streaks with spectral tinting
 * - 10-slot Expanding Screen-Space Space-Time Ripple Ring Buffer with sinusoidal gravitational lensing
 *   + RGB Chromatic Prism Fringe (三棱镜微色散边缘) blended with each skill's authentic elemental hue
 * - Chroma-Preserving Soft-Knee Highlight Compression + Hue-Locked Filmic Tone Mapping:
 *   stacking 8+ overlapping skills stays jewel-rich & distinct instead of blowing out to flat white!
 * - Real-time VisualSettings controls (vfxBrightness, vfxOpacity, rippleStrength, lightWaveStrength, threatClarity)
 */

export const MAX_SPACE_RIPPLES = 10;
export const MAX_SHOCKWAVE_DISTORTIONS = MAX_SPACE_RIPPLES;
const BLOOM_MIP_COUNT = 4; // 1/2, 1/4, 1/8, 1/16

export interface PostProcessState {
  readonly enabled: boolean;
  readonly isHdr: boolean;
  readonly width: number;
  readonly height: number;
  readonly activeDistortions: number;
  readonly chroma: number;
  readonly intensity: VisualIntensity;
  readonly settings: VisualSettings;
}

interface RenderTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
}

const POST_VERT = `#version 300 es
precision highp float;
out vec2 v_uv;
void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  v_uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

// Soft-knee Chroma-Preserving HDR bright-pass extraction
const BRIGHT_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_scene;
uniform sampler2D u_emissive;
uniform float u_threshold;
uniform float u_knee;

vec3 safeRgb(vec3 c) {
  return vec3(
    (isnan(c.r) || isinf(c.r)) ? 0.0 : max(c.r, 0.0),
    (isnan(c.g) || isinf(c.g)) ? 0.0 : max(c.g, 0.0),
    (isnan(c.b) || isinf(c.b)) ? 0.0 : max(c.b, 0.0)
  );
}

// Preserves r:g:b hue ratio under extreme additive overlap instead of clipping dominant channel to white
vec3 compressBloomSeed(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak <= 1.15) return c;
  float over = peak - 1.15;
  float compressed = 1.15 + over / (1.0 + over * 0.62);
  return c * (compressed / peak);
}

vec3 liftChroma(vec3 c, float amount) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return max(vec3(0.0), mix(vec3(luma), c, amount));
}

void main() {
  vec3 sceneCol = safeRgb(texture(u_scene, v_uv).rgb);
  vec3 emisCol = safeRgb(texture(u_emissive, v_uv).rgb);
  // Compress stacked emissive first so multi-skill overlaps keep crisp elemental hues inside bloom!
  // L1/L2 scene floor contribution kept low (0.30) so only focal peaks & sharp neon edges bloom!
  vec3 emisCapped = compressBloomSeed(emisCol * 1.06);
  vec3 combined = sceneCol * 0.30 + emisCapped;

  float lum = max(combined.r, max(combined.g, combined.b));
  float soft = lum - u_threshold + u_knee;
  soft = clamp(soft, 0.0, 2.0 * u_knee);
  soft = (soft * soft) / max(4.0 * u_knee, 0.0001);
  float contrib = max(soft, lum - u_threshold) / max(lum, 0.0001);

  vec3 bloomSeed = compressBloomSeed(combined * clamp(contrib, 0.0, 1.24));
  bloomSeed = liftChroma(bloomSeed, 1.18);
  fragColor = vec4(bloomSeed, 1.0);
}
`;

// Dual-Kawase 5-tap downsample pass
const KAWASE_DOWN_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;
uniform vec2 u_halfPixel;
uniform float u_offset;

void main() {
  vec2 o = u_halfPixel * u_offset;
  vec3 sum = texture(u_tex, v_uv).rgb * 4.0;
  sum += texture(u_tex, v_uv - o).rgb;
  sum += texture(u_tex, v_uv + o).rgb;
  sum += texture(u_tex, v_uv + vec2(o.x, -o.y)).rgb;
  sum += texture(u_tex, v_uv - vec2(o.x, -o.y)).rgb;
  fragColor = vec4(sum * 0.125, 1.0);
}
`;

// Dual-Kawase 8-tap upsample + pyramid combine pass
const KAWASE_UP_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_lowTex;
uniform sampler2D u_highTex;
uniform vec2 u_halfPixel;
uniform float u_offset;
uniform float u_highWeight;
uniform float u_lowWeight;

void main() {
  vec2 o = u_halfPixel * u_offset;
  vec3 up = texture(u_lowTex, v_uv + vec2(-o.x * 2.0, 0.0)).rgb;
  up += texture(u_lowTex, v_uv + vec2(-o.x, o.y)).rgb * 2.0;
  up += texture(u_lowTex, v_uv + vec2(0.0, o.y * 2.0)).rgb;
  up += texture(u_lowTex, v_uv + vec2(o.x, o.y)).rgb * 2.0;
  up += texture(u_lowTex, v_uv + vec2(o.x * 2.0, 0.0)).rgb;
  up += texture(u_lowTex, v_uv + vec2(o.x, -o.y)).rgb * 2.0;
  up += texture(u_lowTex, v_uv + vec2(0.0, -o.y * 2.0)).rgb;
  up += texture(u_lowTex, v_uv + vec2(-o.x, -o.y)).rgb * 2.0;
  up *= (1.0 / 12.0);

  vec3 high = texture(u_highTex, v_uv).rgb;
  fragColor = vec4(high * u_highWeight + up * u_lowWeight, 1.0);
}
`;

// Anamorphic Horizontal Prism Flare Extraction
const ANAMORPHIC_EXTRACT_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_emissive;
uniform vec2 u_texelSize;
uniform float u_threshold;

vec3 extractPeak(vec2 uv) {
  vec3 c = max(texture(u_emissive, uv).rgb, vec3(0.0));
  float lum = max(c.r, max(c.g, c.b));
  float excess = max(0.0, lum - u_threshold);
  return c * (excess / max(lum, 0.0001));
}

void main() {
  float stepX = u_texelSize.x * 2.2;
  vec3 acc = extractPeak(v_uv) * 0.24;
  for (int i = 1; i <= 4; i++) {
    float fi = float(i);
    float w = 0.21 * exp(-fi * 0.44);
    vec3 leftC = extractPeak(v_uv - vec2(stepX * fi, 0.0));
    vec3 rightC = extractPeak(v_uv + vec2(stepX * fi, 0.0));
    vec3 prismL = vec3(1.0 + 0.08 * fi, 0.96, 1.0 + 0.14 * fi);
    vec3 prismR = vec3(1.0 + 0.12 * fi, 0.98, 1.0 + 0.06 * fi);
    acc += leftC * prismL * w + rightC * prismR * w;
  }
  fragColor = vec4(min(acc, vec3(5.0)), 1.0);
}
`;

// Second wide horizontal optical stretch pass
const ANAMORPHIC_BLUR_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;
uniform vec2 u_texelSize;

void main() {
  float stepX = u_texelSize.x * 4.2;
  vec3 acc = texture(u_tex, v_uv).rgb * 0.22;
  for (int i = 1; i <= 5; i++) {
    float fi = float(i);
    float w = 0.19 * exp(-fi * 0.36);
    vec3 l = texture(u_tex, v_uv - vec2(stepX * fi, 0.0)).rgb;
    vec3 r = texture(u_tex, v_uv + vec2(stepX * fi, 0.0)).rgb;
    acc += (l + r) * w;
  }
  fragColor = vec4(acc, 1.0);
}
`;

// Final Screen Composite:
// - Up to 10 expanding Space-Time Ripples (sinusoidal lensing + RGB Chromatic Prism Fringe)
// - Chroma-Preserving Soft-Knee Highlight Compression on stacked emissives (NO white washout!)
// - Jewel-Neon Vibrance Boost on 4-level Dual-Kawase Bloom & Anamorphic Flares
// - Hue-Locked Filmic Tone Mapping (retains rich elemental color separation even at max burst!)
const POST_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_scene;
uniform sampler2D u_emissive;
uniform sampler2D u_bloom;
uniform sampler2D u_anamorphic;
uniform float u_bloomStrength;
uniform float u_flareStrength;
uniform float u_emissiveGain;
uniform float u_chroma;
uniform float u_exposure;
uniform float u_aspect;
uniform float u_rippleScale;
uniform float u_causticGain;
uniform float u_threatClarity;
uniform vec3 u_waveColA;
uniform vec3 u_waveColB;
uniform vec3 u_waveColC;
uniform int u_rippleCount;
uniform vec4 u_ripplesA[10]; // uvX, uvY, radiusUv, thicknessUv
uniform vec4 u_ripplesB[10]; // r, g, b, strengthFade

float acesScalar(float x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 acesPerChannel(vec3 x) {
  return vec3(acesScalar(x.r), acesScalar(x.g), acesScalar(x.b));
}

// Adaptive vibrance boost: deepens translucent colored neon without clipping already-saturated edges
vec3 boostVibrance(vec3 c, float amount) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float sat = (maxC - minC) / max(maxC, 0.0001);
  float factor = 1.0 + (amount - 1.0) * (1.0 - sat * 0.32);
  return max(vec3(0.0), mix(vec3(luma), c, factor));
}

// Max-Channel Soft-Knee Compression: strictly preserves r:g:b hue proportions when 8+ skills stack!
// Mixes only 15%~20% luminous highlight lift at genuine focal peaks (never bleaches to flat dead white!)
vec3 compressMaxChannel(vec3 c, float knee, float slope, float maxHighlightMix) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak <= knee) return c;
  float over = peak - knee;
  float compressedPeak = knee + over / (1.0 + over * slope);
  vec3 hueLocked = c * (compressedPeak / peak);
  // Subtle pearlescent tinted highlight only at ultra-concentrated impact cores
  float highlightAmt = smoothstep(knee * 1.45, knee * 4.4, peak) * maxHighlightMix;
  vec3 pastelLift = mix(hueLocked, vec3(compressedPeak * 0.98), highlightAmt);
  return pastelLift;
}

// Chroma-Preserving Filmic Tonemap: ACES tonal contrast curve applied to scalar peak to lock hue!
vec3 chromaPreservingFilmic(vec3 x) {
  float peak = max(x.r, max(x.g, x.b));
  if (peak <= 0.0001) return vec3(0.0);
  float mappedPeak = acesScalar(peak);
  vec3 hueLocked = x * (mappedPeak / peak);
  // Keep gentle micro-shoulder sheen (<= 18% blend) only on ultra-high peaks so colors stay jewel-pure
  float shoulder = smoothstep(1.25, 3.8, peak) * 0.18;
  vec3 perChan = acesPerChannel(x);
  return clamp(mix(hueLocked, perChan, shoulder), 0.0, 1.0);
}

vec3 safeRgb(vec3 c) {
  return vec3(
    (isnan(c.r) || isinf(c.r)) ? 0.0 : max(c.r, 0.0),
    (isnan(c.g) || isinf(c.g)) ? 0.0 : max(c.g, 0.0),
    (isnan(c.b) || isinf(c.b)) ? 0.0 : max(c.b, 0.0)
  );
}

// Fast Interleaved Gradient Noise to eliminate 8-bit dark-space banding
float ignDither(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy))) - 0.5;
}

void main() {
  // 1. Expanding Screen-Space Space-Time Ripples (Sinusoidal Lensing + RGB Chromatic Prism Fringe)
  vec2 glowWarp = vec2(0.0);
  vec2 sceneWarp = vec2(0.0);
  vec3 rippleCaustic = vec3(0.0);
  float rippleDispersion = 0.0;

  if (u_rippleCount > 0 && u_rippleScale > 0.001) {
    float sceneFactor = u_threatClarity > 0.5 ? 0.0028 : 0.0052;
    for (int i = 0; i < 10; i++) {
      if (i >= u_rippleCount) break;
      vec4 ra = u_ripplesA[i];
      vec4 rb = u_ripplesB[i];
      float strengthFade = rb.w;
      vec2 delta = vec2((v_uv.x - ra.x) * u_aspect, v_uv.y - ra.y);
      float dist = length(delta);
      float r = ra.z;
      float thick = max(ra.w, 0.014);
      float diff = dist - r;
      if (abs(diff) > thick * 2.9) continue;

      float normD = diff / thick;
      float band = exp(-(normD * normD));
      float wave = sin((diff / (thick * 0.42)) * 3.14159265) * band * strengthFade * u_rippleScale;

      vec2 dir = dist > 0.0005 ? (delta / dist) : vec2(0.0);
      vec2 uvDir = vec2(dir.x / max(u_aspect, 0.5), dir.y);
      glowWarp += uvDir * wave * 0.024;
      sceneWarp += uvDir * wave * sceneFactor;
      rippleDispersion += abs(wave) * 0.0052;

      // Chromatic Prism Fringe: slight radial RGB dispersion across wavefront crest + authentic elemental tint!
      float invW = 1.0 / (thick * 0.21);
      float dR = (diff - thick * 0.16) * invW;
      float dG = diff * (invW * 1.15);
      float dB = (diff + thick * 0.16) * invW;
      float dE = (diff + thick * 0.54) / (thick * 0.18);
      float rBand = exp(-(dR * dR));
      float gBand = exp(-(dG * dG));
      float bBand = exp(-(dB * dB));
      float echoBand = exp(-(dE * dE)) * 0.52;
      float ringAng = atan(delta.y, delta.x);
      float facetGlint = pow(max(0.0001, 0.5 + 0.5 * cos(ringAng * 12.0)), 6.0) * gBand * 0.58;

      vec3 primaryCol = rb.rgb;
      vec3 prismFringe = vec3(rBand * 1.12, gBand * 0.96, bBand * 1.18);
      vec3 prismTint = mix(primaryCol * (rBand * 0.5 + gBand * 0.75 + bBand * 0.5), prismFringe * mix(vec3(0.95), primaryCol, 0.45), 0.52);
      vec3 tintedCore = mix(primaryCol, vec3(1.0, 0.96, 0.88), 0.36);
      vec3 crest = prismTint * 1.18
                 + primaryCol * (echoBand * 0.95)
                 + tintedCore * (gBand * 0.42 + facetGlint * 0.72);
      rippleCaustic += crest * strengthFade * u_causticGain;
    }

    // Cap scene warp cleanly so enemy projectiles & ship hull stay razor-sharp!
    float swLen = length(sceneWarp);
    float swCap = u_threatClarity > 0.5 ? 0.0038 : 0.0062;
    if (swLen > swCap) {
      sceneWarp *= (swCap / swLen);
    }
    float gwLen = length(glowWarp);
    if (gwLen > 0.028) {
      glowWarp *= (0.028 / gwLen);
    }
  }

  vec2 sceneUv = clamp(v_uv + sceneWarp, vec2(0.001), vec2(0.999));
  vec2 glowUv = clamp(v_uv + glowWarp, vec2(0.001), vec2(0.999));

  vec3 s = safeRgb(texture(u_scene, sceneUv).rgb);

  // 2. Dynamic Impulse Spectral Chromatic Dispersion on emissive & bloom only
  vec2 fromCenter = v_uv - vec2(0.5);
  float distC = length(fromCenter);
  float totalChroma = u_chroma + min(0.0062, rippleDispersion);
  vec2 chromaShift = fromCenter * (totalChroma * (0.45 + 1.15 * distC));

  vec3 e;
  vec3 b;
  if (totalChroma > 0.0005) {
    e = vec3(
      safeRgb(texture(u_emissive, clamp(glowUv + chromaShift, vec2(0.001), vec2(0.999))).rgb).r,
      safeRgb(texture(u_emissive, glowUv).rgb).g,
      safeRgb(texture(u_emissive, clamp(glowUv - chromaShift, vec2(0.001), vec2(0.999))).rgb).b
    );
    b = vec3(
      safeRgb(texture(u_bloom, clamp(glowUv + chromaShift * 1.45, vec2(0.001), vec2(0.999))).rgb).r,
      safeRgb(texture(u_bloom, glowUv).rgb).g,
      safeRgb(texture(u_bloom, clamp(glowUv - chromaShift * 1.45, vec2(0.001), vec2(0.999))).rgb).b
    );
  } else {
    e = safeRgb(texture(u_emissive, glowUv).rgb);
    b = safeRgb(texture(u_bloom, glowUv).rgb);
  }

  vec3 flare = safeRgb(texture(u_anamorphic, glowUv).rgb);

  // 3. Chroma-Preserving Soft-Knee Compression on Emissive + Jewel-Neon Vibrance on Bloom & Flares
  vec3 eCompressed = compressMaxChannel(e * u_emissiveGain, 1.15, 0.58, 0.18);
  vec3 bJewel = compressMaxChannel(boostVibrance(b, 1.24), 1.05, 0.62, 0.14);
  vec3 flareJewel = compressMaxChannel(boostVibrance(flare, 1.20), 0.96, 0.64, 0.12);
  vec3 rippleJewel = compressMaxChannel(boostVibrance(rippleCaustic, 1.16), 1.08, 0.58, 0.16);

  // 4. Combine Radiance Layers & Apply Hue-Locked Filmic Tonemap (NO flat white blowout!)
  vec3 hdr = s + eCompressed + bJewel * u_bloomStrength + flareJewel * u_flareStrength + rippleJewel;
  hdr = compressMaxChannel(hdr, 1.38, 0.52, 0.18);

  // Subtle deep-space shadow-floor polish: deepens dark blacks without clipping vivid colored edges
  float hdrPeak = max(hdr.r, max(hdr.g, hdr.b));
  hdr = max(vec3(0.0), hdr - vec3(0.007) * (1.0 - smoothstep(0.0, 0.16, hdrPeak)));

  // Subtle optical lens sanctuary vignette (preserves center clarity, deepens corners)
  float vig = 1.0 - smoothstep(0.48, 0.98, distC) * 0.16;
  hdr *= vig;

  vec3 mapped = chromaPreservingFilmic(hdr * u_exposure);
  // Subtle jewel-clarity vibrance finish so overlapping hues stay lush & sharp against deep blacks
  mapped = clamp(boostVibrance(mapped, 1.08), 0.0, 1.0);
  // Subtle +/- 0.5 LSB dither removes dark nebula 8-bit color banding cleanly
  mapped = clamp(mapped + ignDither(gl_FragCoord.xy) * (1.0 / 255.0), 0.0, 1.0);
  fragColor = vec4(mapped, 1.0);
}
`;

function compilePostShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create post-process WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Unknown post-process shader error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function linkPostProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compilePostShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compilePostShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Failed to create post-process WebGL program');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Unknown post-process link error';
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

function createTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  internalFormat: number,
  type: number,
): RenderTarget | null {
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) {
    if (tex) gl.deleteTexture(tex);
    if (fbo) gl.deleteFramebuffer(fbo);
    return null;
  }

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, gl.RGBA, type, null);

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);

  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    return null;
  }

  return { fbo, tex, width, height };
}

function destroyTarget(gl: WebGL2RenderingContext, target: RenderTarget | null): void {
  if (!target) return;
  gl.deleteFramebuffer(target.fbo);
  gl.deleteTexture(target.tex);
}

export class PostProcessPipeline {
  private readonly gl: WebGL2RenderingContext;
  private readonly quadVao: WebGLVertexArrayObject;

  private readonly brightProgram: WebGLProgram;
  private readonly downProgram: WebGLProgram;
  private readonly upProgram: WebGLProgram;
  private readonly anamExtractProgram: WebGLProgram;
  private readonly anamBlurProgram: WebGLProgram;
  private readonly postProgram: WebGLProgram;

  private readonly brightLoc: {
    scene: WebGLUniformLocation | null;
    emissive: WebGLUniformLocation | null;
    threshold: WebGLUniformLocation | null;
    knee: WebGLUniformLocation | null;
  };
  private readonly downLoc: {
    tex: WebGLUniformLocation | null;
    halfPixel: WebGLUniformLocation | null;
    offset: WebGLUniformLocation | null;
  };
  private readonly upLoc: {
    lowTex: WebGLUniformLocation | null;
    highTex: WebGLUniformLocation | null;
    halfPixel: WebGLUniformLocation | null;
    offset: WebGLUniformLocation | null;
    highWeight: WebGLUniformLocation | null;
    lowWeight: WebGLUniformLocation | null;
  };
  private readonly anamExtractLoc: {
    emissive: WebGLUniformLocation | null;
    texelSize: WebGLUniformLocation | null;
    threshold: WebGLUniformLocation | null;
  };
  private readonly anamBlurLoc: {
    tex: WebGLUniformLocation | null;
    texelSize: WebGLUniformLocation | null;
  };
  private readonly postLoc: {
    scene: WebGLUniformLocation | null;
    emissive: WebGLUniformLocation | null;
    bloom: WebGLUniformLocation | null;
    anamorphic: WebGLUniformLocation | null;
    bloomStrength: WebGLUniformLocation | null;
    flareStrength: WebGLUniformLocation | null;
    emissiveGain: WebGLUniformLocation | null;
    chroma: WebGLUniformLocation | null;
    exposure: WebGLUniformLocation | null;
    aspect: WebGLUniformLocation | null;
    rippleScale: WebGLUniformLocation | null;
    causticGain: WebGLUniformLocation | null;
    threatClarity: WebGLUniformLocation | null;
    waveColA: WebGLUniformLocation | null;
    waveColB: WebGLUniformLocation | null;
    waveColC: WebGLUniformLocation | null;
    rippleCount: WebGLUniformLocation | null;
    ripplesA: WebGLUniformLocation | null;
    ripplesB: WebGLUniformLocation | null;
  };

  private internalFormat: number;
  private texType: number;
  private hdrSupported = false;
  private enabled = false;

  private width = 0;
  private height = 0;
  private chromaImpulse = 0;
  private intensity: VisualIntensity = 'surge';
  private settings: VisualSettings = { ...DEFAULT_VISUAL_SETTINGS };

  // Zero-GC 10-slot Expanding Space-Time Ripple Ring Buffer
  private readonly rippleWorldX = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleWorldY = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleRadius = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleMaxRadius = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleThickness = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleStrengthArr = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleAge = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleMaxAge = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleHue = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleR = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleG = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleB = new Float32Array(MAX_SPACE_RIPPLES);
  private readonly rippleActive = new Uint8Array(MAX_SPACE_RIPPLES);
  private rippleCursor = 0;
  private activeRippleCount = 0;

  private readonly ripplesUniformA = new Float32Array(MAX_SPACE_RIPPLES * 4);
  private readonly ripplesUniformB = new Float32Array(MAX_SPACE_RIPPLES * 4);

  private sceneTarget: RenderTarget | null = null;
  private emissiveTarget: RenderTarget | null = null;
  private readonly downTargets: (RenderTarget | null)[] = new Array(BLOOM_MIP_COUNT).fill(null);
  private readonly upTargets: (RenderTarget | null)[] = new Array(BLOOM_MIP_COUNT - 1).fill(null);
  private anamTargetA: RenderTarget | null = null;
  private anamTargetB: RenderTarget | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;

    const extColorFloat = gl.getExtension('EXT_color_buffer_float');
    const extColorHalfFloat = gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');

    if (extColorFloat || extColorHalfFloat) {
      this.internalFormat = gl.RGBA16F;
      this.texType = gl.HALF_FLOAT;
      this.hdrSupported = true;
    } else {
      this.internalFormat = gl.RGBA8;
      this.texType = gl.UNSIGNED_BYTE;
      this.hdrSupported = false;
    }

    const quadVao = gl.createVertexArray();
    if (!quadVao) throw new Error('Failed to create post-process VAO');
    this.quadVao = quadVao;

    this.brightProgram = linkPostProgram(gl, POST_VERT, BRIGHT_FRAG);
    this.downProgram = linkPostProgram(gl, POST_VERT, KAWASE_DOWN_FRAG);
    this.upProgram = linkPostProgram(gl, POST_VERT, KAWASE_UP_FRAG);
    this.anamExtractProgram = linkPostProgram(gl, POST_VERT, ANAMORPHIC_EXTRACT_FRAG);
    this.anamBlurProgram = linkPostProgram(gl, POST_VERT, ANAMORPHIC_BLUR_FRAG);
    this.postProgram = linkPostProgram(gl, POST_VERT, POST_FRAG);

    this.brightLoc = {
      scene: gl.getUniformLocation(this.brightProgram, 'u_scene'),
      emissive: gl.getUniformLocation(this.brightProgram, 'u_emissive'),
      threshold: gl.getUniformLocation(this.brightProgram, 'u_threshold'),
      knee: gl.getUniformLocation(this.brightProgram, 'u_knee'),
    };
    this.downLoc = {
      tex: gl.getUniformLocation(this.downProgram, 'u_tex'),
      halfPixel: gl.getUniformLocation(this.downProgram, 'u_halfPixel'),
      offset: gl.getUniformLocation(this.downProgram, 'u_offset'),
    };
    this.upLoc = {
      lowTex: gl.getUniformLocation(this.upProgram, 'u_lowTex'),
      highTex: gl.getUniformLocation(this.upProgram, 'u_highTex'),
      halfPixel: gl.getUniformLocation(this.upProgram, 'u_halfPixel'),
      offset: gl.getUniformLocation(this.upProgram, 'u_offset'),
      highWeight: gl.getUniformLocation(this.upProgram, 'u_highWeight'),
      lowWeight: gl.getUniformLocation(this.upProgram, 'u_lowWeight'),
    };
    this.anamExtractLoc = {
      emissive: gl.getUniformLocation(this.anamExtractProgram, 'u_emissive'),
      texelSize: gl.getUniformLocation(this.anamExtractProgram, 'u_texelSize'),
      threshold: gl.getUniformLocation(this.anamExtractProgram, 'u_threshold'),
    };
    this.anamBlurLoc = {
      tex: gl.getUniformLocation(this.anamBlurProgram, 'u_tex'),
      texelSize: gl.getUniformLocation(this.anamBlurProgram, 'u_texelSize'),
    };
    this.postLoc = {
      scene: gl.getUniformLocation(this.postProgram, 'u_scene'),
      emissive: gl.getUniformLocation(this.postProgram, 'u_emissive'),
      bloom: gl.getUniformLocation(this.postProgram, 'u_bloom'),
      anamorphic: gl.getUniformLocation(this.postProgram, 'u_anamorphic'),
      bloomStrength: gl.getUniformLocation(this.postProgram, 'u_bloomStrength'),
      flareStrength: gl.getUniformLocation(this.postProgram, 'u_flareStrength'),
      emissiveGain: gl.getUniformLocation(this.postProgram, 'u_emissiveGain'),
      chroma: gl.getUniformLocation(this.postProgram, 'u_chroma'),
      exposure: gl.getUniformLocation(this.postProgram, 'u_exposure'),
      aspect: gl.getUniformLocation(this.postProgram, 'u_aspect'),
      rippleScale: gl.getUniformLocation(this.postProgram, 'u_rippleScale'),
      causticGain: gl.getUniformLocation(this.postProgram, 'u_causticGain'),
      threatClarity: gl.getUniformLocation(this.postProgram, 'u_threatClarity'),
      waveColA: gl.getUniformLocation(this.postProgram, 'u_waveColA'),
      waveColB: gl.getUniformLocation(this.postProgram, 'u_waveColB'),
      waveColC: gl.getUniformLocation(this.postProgram, 'u_waveColC'),
      rippleCount: gl.getUniformLocation(this.postProgram, 'u_rippleCount'),
      ripplesA: gl.getUniformLocation(this.postProgram, 'u_ripplesA[0]'),
      ripplesB: gl.getUniformLocation(this.postProgram, 'u_ripplesB[0]'),
    };
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get isHdr(): boolean {
    return this.hdrSupported;
  }

  setVisualIntensity(level: VisualIntensity): void {
    this.intensity = level;
    const preset =
      level === 'surge'
        ? VISUAL_PRESETS.spectacle.settings
        : level === 'radiant'
          ? VISUAL_PRESETS.balanced.settings
          : VISUAL_PRESETS.clarity.settings;
    this.settings = { ...preset };
  }

  setVisualSettings(settings: VisualSettings): void {
    this.settings = sanitizeVisualSettings(settings);
    this.intensity =
      this.settings.vfxBrightness >= 1.15
        ? 'surge'
        : this.settings.vfxBrightness <= 0.72
          ? 'standard'
          : 'radiant';
  }

  getState(): PostProcessState {
    return {
      enabled: this.enabled,
      isHdr: this.hdrSupported,
      width: this.width,
      height: this.height,
      activeDistortions: this.activeRippleCount,
      chroma: this.chromaImpulse,
      intensity: this.intensity,
      settings: this.settings,
    };
  }

  private destroyAllTargets(): void {
    const gl = this.gl;
    destroyTarget(gl, this.sceneTarget);
    destroyTarget(gl, this.emissiveTarget);
    destroyTarget(gl, this.anamTargetA);
    destroyTarget(gl, this.anamTargetB);
    this.sceneTarget = null;
    this.emissiveTarget = null;
    this.anamTargetA = null;
    this.anamTargetB = null;
    for (let i = 0; i < this.downTargets.length; i++) {
      destroyTarget(gl, this.downTargets[i]);
      this.downTargets[i] = null;
    }
    for (let i = 0; i < this.upTargets.length; i++) {
      destroyTarget(gl, this.upTargets[i]);
      this.upTargets[i] = null;
    }
  }

  private allocateTargets(w: number, h: number, internalFormat: number, type: number): boolean {
    const gl = this.gl;
    this.destroyAllTargets();

    const scene = createTarget(gl, w, h, internalFormat, type);
    const emissive = createTarget(gl, w, h, internalFormat, type);
    if (!scene || !emissive) {
      destroyTarget(gl, scene);
      destroyTarget(gl, emissive);
      return false;
    }

    this.sceneTarget = scene;
    this.emissiveTarget = emissive;

    // 4-level Dual-Kawase pyramid (1/2, 1/4, 1/8, 1/16)
    let mw = w;
    let mh = h;
    for (let i = 0; i < BLOOM_MIP_COUNT; i++) {
      mw = Math.max(2, mw >> 1);
      mh = Math.max(2, mh >> 1);
      const dt = createTarget(gl, mw, mh, internalFormat, type);
      if (!dt) {
        this.destroyAllTargets();
        return false;
      }
      this.downTargets[i] = dt;
    }

    for (let i = 0; i < BLOOM_MIP_COUNT - 1; i++) {
      const ref = this.downTargets[i]!;
      const ut = createTarget(gl, ref.width, ref.height, internalFormat, type);
      if (!ut) {
        this.destroyAllTargets();
        return false;
      }
      this.upTargets[i] = ut;
    }

    // Dedicated 1/4-res targets for Anamorphic Horizontal Prism Flare Streaks
    const aw = Math.max(2, w >> 2);
    const ah = Math.max(2, h >> 2);
    const anamA = createTarget(gl, aw, ah, internalFormat, type);
    const anamB = createTarget(gl, aw, ah, internalFormat, type);
    if (!anamA || !anamB) {
      destroyTarget(gl, anamA);
      destroyTarget(gl, anamB);
      this.destroyAllTargets();
      return false;
    }
    this.anamTargetA = anamA;
    this.anamTargetB = anamB;

    return true;
  }

  resize(w: number, h: number): void {
    const pxW = Math.max(2, Math.round(w));
    const pxH = Math.max(2, Math.round(h));
    if (this.width === pxW && this.height === pxH && this.enabled) return;

    this.width = pxW;
    this.height = pxH;

    if (this.allocateTargets(pxW, pxH, this.internalFormat, this.texType)) {
      this.enabled = true;
      return;
    }

    if (this.hdrSupported) {
      this.hdrSupported = false;
      this.internalFormat = this.gl.RGBA8;
      this.texType = this.gl.UNSIGNED_BYTE;
      if (this.allocateTargets(pxW, pxH, this.internalFormat, this.texType)) {
        this.enabled = true;
        return;
      }
    }

    this.enabled = false;
  }

  clearTrails(): void {
    this.chromaImpulse = 0;
    this.rippleActive.fill(0);
    this.activeRippleCount = 0;
  }

  beginScene(): void {
    const gl = this.gl;
    if (!this.enabled || !this.sceneTarget) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneTarget.fbo);
    gl.viewport(0, 0, this.width, this.height);
  }

  resumeScene(): void {
    const gl = this.gl;
    if (!this.enabled || !this.sceneTarget) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneTarget.fbo);
    gl.viewport(0, 0, this.width, this.height);
  }

  beginEmissivePass(): void {
    const gl = this.gl;
    if (!this.enabled || !this.emissiveTarget) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.emissiveTarget.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /**
   * Queues an expanding world-space Space-Time Ripple in the 10-slot zero-GC ring buffer.
   */
  triggerSpaceRipple(
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength = 0.9,
    hue = 0.55,
  ): void {
    if (this.settings.rippleStrength <= 0.001) return;
    const clampedRadius = Math.max(90, Math.min(960, maxRadius));
    const idx = this.rippleCursor;
    this.rippleCursor = (this.rippleCursor + 1) % MAX_SPACE_RIPPLES;

    this.rippleWorldX[idx] = worldX;
    this.rippleWorldY[idx] = worldY;
    this.rippleRadius[idx] = 18;
    this.rippleMaxRadius[idx] = clampedRadius;
    this.rippleThickness[idx] = Math.max(36, Math.min(96, clampedRadius * 0.14));
    this.rippleStrengthArr[idx] = Math.max(0.2, Math.min(1.5, strength));
    this.rippleAge[idx] = 0;
    this.rippleMaxAge[idx] = Math.max(0.55, Math.min(1.3, 0.48 + clampedRadius / 780));
    this.rippleHue[idx] = ((hue % 1) + 1) % 1;
    const rgb = resolveElementalRippleColor(hue);
    this.rippleR[idx] = rgb[0];
    this.rippleG[idx] = rgb[1];
    this.rippleB[idx] = rgb[2];
    this.rippleActive[idx] = 1;
  }

  /**
   * Legacy distortion hook: routes into the new expanding Space-Time Ripple ring buffer.
   */
  triggerShockwaveDistortion(
    worldX: number,
    worldY: number,
    maxRadiusWorld: number,
    strength = 0.044,
  ): void {
    this.triggerSpaceRipple(worldX, worldY, maxRadiusWorld, Math.min(1.25, strength * 16), 0.58);
  }

  /**
   * Triggers a crisp 100-240ms Dynamic Impulse Spectral Chromatic Dispersion spike.
   */
  triggerChromaBurst(amount: number): void {
    if (amount <= 0) return;
    const clamped = Math.min(0.015, amount);
    if (clamped > this.chromaImpulse) {
      this.chromaImpulse = clamped;
    }
  }

  /**
   * Zero-GC packer exposing up to `maxCount` active world-space expanding Space-Time Ripples
   * so `BG_FRAG` can bend & ignite the battlefield Space-Time Lattice directly in world coordinates.
   */
  packActiveWorldRipples(outA: Float32Array, outB: Float32Array, maxCount = 6): number {
    if (this.settings.rippleStrength <= 0.001) return 0;
    let count = 0;
    for (let i = 0; i < MAX_SPACE_RIPPLES && count < maxCount; i++) {
      if (this.rippleActive[i] === 0) continue;
      const maxAge = this.rippleMaxAge[i];
      const prog = Math.max(0, Math.min(1, this.rippleAge[i] / Math.max(0.001, maxAge)));
      const fade = Math.sin(Math.min(1, prog * 5.0) * Math.PI * 0.5) * Math.pow(1 - prog, 1.35);
      if (fade <= 0.01) continue;
      const o = count * 4;
      outA[o] = this.rippleWorldX[i];
      outA[o + 1] = this.rippleWorldY[i];
      outA[o + 2] = this.rippleRadius[i];
      outA[o + 3] = this.rippleThickness[i];
      outB[o] = this.rippleR[i];
      outB[o + 1] = this.rippleG[i];
      outB[o + 2] = this.rippleB[i];
      outB[o + 3] = this.rippleStrengthArr[i] * fade;
      count++;
    }
    return count;
  }

  compositeToScreen(
    dt: number,
    _time: number,
    camX = 0,
    camY = 0,
    cssWidth = 1280,
    cssHeight = 720,
    waveColA: readonly [number, number, number] = [0.125, 0.89, 0.815],
    waveColB: readonly [number, number, number] = [0.85, 1.0, 0.28],
    waveColC: readonly [number, number, number] = [1.0, 0.18, 0.52],
  ): void {
    const gl = this.gl;
    if (
      !this.enabled ||
      !this.sceneTarget ||
      !this.emissiveTarget ||
      !this.anamTargetA ||
      !this.anamTargetB
    ) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      return;
    }

    const s = this.settings;
    const safeW = Math.max(1, cssWidth);
    const safeH = Math.max(1, cssHeight);
    const aspect = safeW / safeH;

    // Advance & pack active expanding Space-Time Ripples (zero GC)
    let packed = 0;
    if (s.rippleStrength > 0.001) {
      for (let i = 0; i < MAX_SPACE_RIPPLES; i++) {
        if (this.rippleActive[i] === 0) continue;
        this.rippleAge[i] += dt;
        const maxAge = this.rippleMaxAge[i];
        if (this.rippleAge[i] >= maxAge) {
          this.rippleActive[i] = 0;
          continue;
        }
        const prog = this.rippleAge[i] / maxAge;
        const eased = 1 - Math.pow(1 - prog, 2.35);
        const curRad = 18 + (this.rippleMaxRadius[i] - 18) * eased;
        this.rippleRadius[i] = curRad;
        // Smooth attack & silky tail fade
        const fade = Math.sin(Math.min(1, prog * 5.0) * Math.PI * 0.5) * Math.pow(1 - prog, 1.35);

        const uvX = 0.5 + (this.rippleWorldX[i] - camX) / safeW;
        const uvY = 0.5 - (this.rippleWorldY[i] - camY) / safeH;
        const radUv = curRad / safeH;
        const thickUv = this.rippleThickness[i] / safeH;

        const o = packed * 4;
        this.ripplesUniformA[o] = uvX;
        this.ripplesUniformA[o + 1] = uvY;
        this.ripplesUniformA[o + 2] = radUv;
        this.ripplesUniformA[o + 3] = thickUv;
        this.ripplesUniformB[o] = this.rippleR[i];
        this.ripplesUniformB[o + 1] = this.rippleG[i];
        this.ripplesUniformB[o + 2] = this.rippleB[i];
        this.ripplesUniformB[o + 3] = this.rippleStrengthArr[i] * fade;
        packed++;
      }
    } else {
      this.rippleActive.fill(0);
    }
    this.activeRippleCount = packed;

    // Exponentially decay chroma impulse (~140-220ms crisp impact window)
    if (this.chromaImpulse > 0.0001) {
      this.chromaImpulse *= Math.exp(-10.5 * Math.max(0.001, dt));
      if (this.chromaImpulse < 0.0001) this.chromaImpulse = 0;
    }

    // Real-time VisualSettings optical scaling:
    // Tighter bloom diffusion + refined gain suppress cluttered haze overlap while keeping blacks deeper and colored edges razor-sharp!
    const bright = s.vfxBrightness; // 0.30..1.40
    const opac = s.vfxOpacity; // 0.20..1.00
    const clarityCap = s.threatClarity ? 0.95 : 1.04;

    const baseBloom = this.hdrSupported ? 0.38 : 0.34;
    const bloomStrength = baseBloom * bright * (0.48 + 0.52 * opac) * clarityCap;
    const baseFlare = this.hdrSupported ? 0.32 : 0.27;
    const flareStrength = baseFlare * Math.max(0, bright - 0.14) * opac;
    const emissiveGain = (0.4 + 0.5 * bright) * (s.threatClarity ? 0.94 : 1.02);
    const chromaScale = Math.max(0, (bright - 0.26) * 0.94) * (s.threatClarity ? 0.92 : 1.08);
    const steadyChroma = bright > 0.92 ? 0.0005 * (bright - 0.5) : 0.0;
    const activeChroma = steadyChroma + this.chromaImpulse * chromaScale;
    const exposure = (this.hdrSupported ? 0.98 : 0.96) + 0.09 * bright;
    const causticGain = 0.8 * bright * opac * s.rippleStrength * (s.threatClarity ? 0.94 : 1.14);

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.quadVao);

    // 1. Soft-Knee HDR Bright-Pass Extraction into Mip 0 (1/2 res)
    const mip0 = this.downTargets[0]!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, mip0.fbo);
    gl.viewport(0, 0, mip0.width, mip0.height);
    gl.useProgram(this.brightProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.tex);
    gl.uniform1i(this.brightLoc.scene, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emissiveTarget.tex);
    gl.uniform1i(this.brightLoc.emissive, 1);

    gl.uniform1f(this.brightLoc.threshold, this.hdrSupported ? 0.86 : 0.76);
    gl.uniform1f(this.brightLoc.knee, 0.22);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. 4-Level Dual-Kawase Downsample (1/2 -> 1/4 -> 1/8 -> 1/16) with tighter halo radius
    gl.useProgram(this.downProgram);
    gl.uniform1i(this.downLoc.tex, 0);
    gl.activeTexture(gl.TEXTURE0);

    for (let i = 1; i < BLOOM_MIP_COUNT; i++) {
      const src = this.downTargets[i - 1]!;
      const dst = this.downTargets[i]!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(this.downLoc.halfPixel, 0.5 / src.width, 0.5 / src.height);
      gl.uniform1f(this.downLoc.offset, i === 1 ? 0.78 : 0.9);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. 4-Level Dual-Kawase Upsample (1/16 -> 1/8 -> 1/4 -> 1/2) emphasizing crisp near-edge jewel glow over wide haze
    gl.useProgram(this.upProgram);
    gl.uniform1i(this.upLoc.lowTex, 0);
    gl.uniform1i(this.upLoc.highTex, 1);

    let lowTarget = this.downTargets[BLOOM_MIP_COUNT - 1]!;
    for (let i = BLOOM_MIP_COUNT - 2; i >= 0; i--) {
      const highTarget = this.downTargets[i]!;
      const outTarget = this.upTargets[i]!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, outTarget.fbo);
      gl.viewport(0, 0, outTarget.width, outTarget.height);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, lowTarget.tex);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, highTarget.tex);

      gl.uniform2f(this.upLoc.halfPixel, 0.5 / lowTarget.width, 0.5 / lowTarget.height);
      gl.uniform1f(this.upLoc.offset, i === 0 ? 0.75 : 0.88);
      gl.uniform1f(this.upLoc.highWeight, i === 0 ? 0.82 : i === 1 ? 0.66 : 0.5);
      gl.uniform1f(this.upLoc.lowWeight, i === 0 ? 0.34 : i === 1 ? 0.38 : 0.36);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      lowTarget = outTarget;
    }

    // 4. Anamorphic Horizontal Prism Flare Streaks (2 passes at 1/4 res)
    if (flareStrength > 0.01) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.anamTargetA.fbo);
      gl.viewport(0, 0, this.anamTargetA.width, this.anamTargetA.height);
      gl.useProgram(this.anamExtractProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.emissiveTarget.tex);
      gl.uniform1i(this.anamExtractLoc.emissive, 0);
      gl.uniform2f(
        this.anamExtractLoc.texelSize,
        1.0 / this.anamTargetA.width,
        1.0 / this.anamTargetA.height,
      );
      gl.uniform1f(this.anamExtractLoc.threshold, this.hdrSupported ? 1.35 : 0.92);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.anamTargetB.fbo);
      gl.viewport(0, 0, this.anamTargetB.width, this.anamTargetB.height);
      gl.useProgram(this.anamBlurProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.anamTargetA.tex);
      gl.uniform1i(this.anamBlurLoc.tex, 0);
      gl.uniform2f(
        this.anamBlurLoc.texelSize,
        1.0 / this.anamTargetB.width,
        1.0 / this.anamTargetB.height,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 5. Final ACES Filmic + Space-Time Ripple Composite Pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.postProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.tex);
    gl.uniform1i(this.postLoc.scene, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emissiveTarget.tex);
    gl.uniform1i(this.postLoc.emissive, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.upTargets[0]!.tex);
    gl.uniform1i(this.postLoc.bloom, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.anamTargetB.tex);
    gl.uniform1i(this.postLoc.anamorphic, 3);

    gl.uniform1f(this.postLoc.bloomStrength, bloomStrength);
    gl.uniform1f(this.postLoc.flareStrength, flareStrength);
    gl.uniform1f(this.postLoc.emissiveGain, emissiveGain);
    gl.uniform1f(this.postLoc.chroma, activeChroma);
    gl.uniform1f(this.postLoc.exposure, exposure);
    gl.uniform1f(this.postLoc.aspect, aspect);
    gl.uniform1f(this.postLoc.rippleScale, s.rippleStrength);
    gl.uniform1f(this.postLoc.causticGain, causticGain);
    gl.uniform1f(this.postLoc.threatClarity, s.threatClarity ? 1.0 : 0.0);
    gl.uniform3f(this.postLoc.waveColA, waveColA[0], waveColA[1], waveColA[2]);
    gl.uniform3f(this.postLoc.waveColB, waveColB[0], waveColB[1], waveColB[2]);
    gl.uniform3f(this.postLoc.waveColC, waveColC[0], waveColC[1], waveColC[2]);
    gl.uniform1i(this.postLoc.rippleCount, packed);
    if (packed > 0) {
      gl.uniform4fv(this.postLoc.ripplesA, this.ripplesUniformA);
      gl.uniform4fv(this.postLoc.ripplesB, this.ripplesUniformB);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.enable(gl.BLEND);
  }

  dispose(): void {
    const gl = this.gl;
    this.destroyAllTargets();
    gl.deleteVertexArray(this.quadVao);
    gl.deleteProgram(this.brightProgram);
    gl.deleteProgram(this.downProgram);
    gl.deleteProgram(this.upProgram);
    gl.deleteProgram(this.anamExtractProgram);
    gl.deleteProgram(this.anamBlurProgram);
    gl.deleteProgram(this.postProgram);
    this.enabled = false;
  }
}
