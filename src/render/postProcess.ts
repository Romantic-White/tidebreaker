import { VisualIntensity } from '../storage/records.ts';

/**
 * AAA Multi-Pass WebGL2 HDR Optical Post-Processing Pipeline for 《棱镜狂潮 · Prism Surge》:
 * - RGBA16F HDR floating-point offscreen FBOs (with seamless RGBA8 fallback)
 * - 4-level Dual-Kawase Bloom pyramid (1/2, 1/4, 1/8, 1/16): razor tight halo + silky wide prismatic glow
 * - 2-pass Anamorphic Horizontal Prism Flare Streaks extracted from HDR > 1.35 luminance highlights
 * - Dynamic Impulse Spectral Chromatic Dispersion (spikes 100-240ms on impacts/fusions, decays to ~0.0007 steady state)
 *   applied strictly to emissive+bloom layers so opaque geometry and dodge readability remain razor-sharp
 * - ACES Filmic Tone Mapping with incandescent white-hot HDR core roll-off + hyper-saturated prism halos
 */

export const MAX_SHOCKWAVE_DISTORTIONS = 4;
const BLOOM_MIP_COUNT = 4; // 1/2, 1/4, 1/8, 1/16

export interface PostProcessState {
  readonly enabled: boolean;
  readonly isHdr: boolean;
  readonly width: number;
  readonly height: number;
  readonly activeDistortions: number;
  readonly chroma: number;
  readonly intensity: VisualIntensity;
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

// Soft-knee HDR bright-pass extraction (keeps obsidian space clean while letting HDR >1.0 stack gloriously)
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

void main() {
  vec3 sceneCol = safeRgb(texture(u_scene, v_uv).rgb);
  vec3 emisCol = safeRgb(texture(u_emissive, v_uv).rgb);
  vec3 combined = sceneCol * 0.52 + emisCol * 1.15;

  float lum = max(combined.r, max(combined.g, combined.b));
  float soft = lum - u_threshold + u_knee;
  soft = clamp(soft, 0.0, 2.0 * u_knee);
  soft = (soft * soft) / max(4.0 * u_knee, 0.0001);
  float contrib = max(soft, lum - u_threshold) / max(lum, 0.0001);

  vec3 bloomSeed = min(combined * clamp(contrib, 0.0, 1.35), vec3(6.0));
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

// Anamorphic Horizontal Prism Flare Extraction (only brightest HDR highlights > 1.38 luminance)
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
  // Prismatic horizontal streak taps (subtle cyan/gold/magenta spectral wings)
  for (int i = 1; i <= 4; i++) {
    float fi = float(i);
    float w = 0.21 * exp(-fi * 0.44);
    vec3 leftC = extractPeak(v_uv - vec2(stepX * fi, 0.0));
    vec3 rightC = extractPeak(v_uv + vec2(stepX * fi, 0.0));
    // Gentle spectral prism tint along outer anamorphic arms
    vec3 prismL = vec3(1.0 + 0.08 * fi, 0.96, 1.0 + 0.14 * fi);
    vec3 prismR = vec3(1.0 + 0.12 * fi, 0.98, 1.0 + 0.06 * fi);
    acc += leftC * prismL * w + rightC * prismR * w;
  }
  fragColor = vec4(min(acc, vec3(5.0)), 1.0);
}
`;

// Second wide horizontal optical stretch pass for silky sci-fi lens streaks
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

// Final Screen Composite: Sharp Scene + Spectral-Dispersed Emissive & Bloom + Anamorphic Flares + ACES Filmic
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
uniform float u_chroma;
uniform float u_exposure;

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 safeRgb(vec3 c) {
  return vec3(
    (isnan(c.r) || isinf(c.r)) ? 0.0 : max(c.r, 0.0),
    (isnan(c.g) || isinf(c.g)) ? 0.0 : max(c.g, 0.0),
    (isnan(c.b) || isinf(c.b)) ? 0.0 : max(c.b, 0.0)
  );
}

void main() {
  // Keep opaque scene (player craft, enemies, grid) 100% razor-sharp and unwarped!
  vec3 s = safeRgb(texture(u_scene, v_uv).rgb);

  // Dynamic Impulse Spectral Chromatic Dispersion on emissive & bloom light only
  vec2 fromCenter = v_uv - vec2(0.5);
  float distC = length(fromCenter);
  vec2 chromaShift = fromCenter * (u_chroma * (0.45 + 1.15 * distC));

  vec3 e;
  vec3 b;
  if (u_chroma > 0.0005) {
    e = vec3(
      safeRgb(texture(u_emissive, v_uv + chromaShift).rgb).r,
      safeRgb(texture(u_emissive, v_uv).rgb).g,
      safeRgb(texture(u_emissive, v_uv - chromaShift).rgb).b
    );
    b = vec3(
      safeRgb(texture(u_bloom, v_uv + chromaShift * 1.4).rgb).r,
      safeRgb(texture(u_bloom, v_uv).rgb).g,
      safeRgb(texture(u_bloom, v_uv - chromaShift * 1.4).rgb).b
    );
  } else {
    e = safeRgb(texture(u_emissive, v_uv).rgb);
    b = safeRgb(texture(u_bloom, v_uv).rgb);
  }

  vec3 flare = safeRgb(texture(u_anamorphic, v_uv).rgb);

  // Combine HDR radiance layers
  vec3 hdr = s + e + b * u_bloomStrength + flare * u_flareStrength;

  // Preserve rich saturation in midtones while smoothly rolling HDR peaks (>1.42) into incandescent white-hot centers!
  float maxChan = max(hdr.r, max(hdr.g, hdr.b));
  if (maxChan > 1.42) {
    float whiteMix = clamp((maxChan - 1.42) * 0.28, 0.0, 0.68);
    hdr = mix(hdr, vec3(maxChan), whiteMix);
  }

  vec3 mapped = acesFilm(hdr * u_exposure);
  // Subtle micro-contrast polish while keeping deep space velvety black
  mapped = mix(mapped, smoothstep(0.0, 1.0, mapped), 0.08);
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
    chroma: WebGLUniformLocation | null;
    exposure: WebGLUniformLocation | null;
  };

  private internalFormat: number;
  private texType: number;
  private hdrSupported = false;
  private enabled = false;

  private width = 0;
  private height = 0;
  private chromaImpulse = 0;
  private intensity: VisualIntensity = 'surge';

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
      chroma: gl.getUniformLocation(this.postProgram, 'u_chroma'),
      exposure: gl.getUniformLocation(this.postProgram, 'u_exposure'),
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
  }

  getState(): PostProcessState {
    return {
      enabled: this.enabled,
      isHdr: this.hdrSupported,
      width: this.width,
      height: this.height,
      activeDistortions: 0,
      chroma: this.chromaImpulse,
      intensity: this.intensity,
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
   * Localized grid ripples are handled in BG_FRAG via world-space impulses; no full-screen UV warp dizziness.
   */
  triggerShockwaveDistortion(_uvX: number, _uvY: number, _maxRadiusUv: number, _strength = 0): void {
    // Handled cleanly in BG_FRAG space-time lattice without blurring gameplay foreground.
  }

  /**
   * Triggers a crisp 100-240ms Dynamic Impulse Spectral Chromatic Dispersion spike
   * (decays cleanly to ~0.0007 steady state so eyes never get fatigued).
   */
  triggerChromaBurst(amount: number): void {
    if (amount <= 0) return;
    const clamped = Math.min(0.015, amount);
    if (clamped > this.chromaImpulse) {
      this.chromaImpulse = clamped;
    }
  }

  compositeToScreen(dt: number, _time: number, _camShiftUvX = 0, _camShiftUvY = 0): void {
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

    // Exponentially decay chroma impulse (~140-220ms crisp impact window)
    if (this.chromaImpulse > 0.0001) {
      this.chromaImpulse *= Math.exp(-10.5 * Math.max(0.001, dt));
      if (this.chromaImpulse < 0.0001) this.chromaImpulse = 0;
    }

    const isSurge = this.intensity === 'surge';
    const isRadiant = this.intensity === 'radiant';
    const bloomStrength = this.hdrSupported
      ? isSurge
        ? 0.64
        : isRadiant
          ? 0.45
          : 0.25
      : isSurge
        ? 0.56
        : isRadiant
          ? 0.4
          : 0.22;
    const flareStrength = this.hdrSupported
      ? isSurge
        ? 0.58
        : isRadiant
          ? 0.34
          : 0.1
      : isSurge
        ? 0.46
        : isRadiant
          ? 0.28
          : 0.08;
    const chromaScale = isSurge ? 1.0 : isRadiant ? 0.62 : 0.18;
    const steadyChroma = isSurge ? 0.0008 : isRadiant ? 0.0004 : 0.0;
    const activeChroma = steadyChroma + this.chromaImpulse * chromaScale;
    const exposure = this.hdrSupported
      ? isSurge
        ? 1.18
        : isRadiant
          ? 1.14
          : 1.1
      : 1.12;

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

    gl.uniform1f(this.brightLoc.threshold, this.hdrSupported ? 0.78 : 0.7);
    gl.uniform1f(this.brightLoc.knee, 0.26);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. 4-Level Dual-Kawase Downsample (1/2 -> 1/4 -> 1/8 -> 1/16)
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
      gl.uniform1f(this.downLoc.offset, i === 1 ? 0.9 : 1.05);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. 4-Level Dual-Kawase Upsample (1/16 -> 1/8 -> 1/4 -> 1/2)
    // Balances razor-crisp tight halo (mip 0/1) with rich atmospheric glow (mip 2/3)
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
      gl.uniform1f(this.upLoc.offset, i === 0 ? 0.9 : 1.05);
      // Mip 0: razor crisp halo dominant; Mip 1/2: silky wide glow
      gl.uniform1f(this.upLoc.highWeight, i === 0 ? 0.8 : i === 1 ? 0.7 : 0.58);
      gl.uniform1f(this.upLoc.lowWeight, i === 0 ? 0.44 : i === 1 ? 0.48 : 0.46);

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

    // 5. Final ACES Filmic Composite Pass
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
    gl.uniform1f(this.postLoc.chroma, activeChroma);
    gl.uniform1f(this.postLoc.exposure, exposure);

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
