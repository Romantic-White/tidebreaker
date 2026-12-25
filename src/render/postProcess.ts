/**
 * Multi-Pass WebGL2 HDR Post-Processing Pipeline for Prism Surge:
 * - Auto-detected RGBA16F HDR offscreen FBOs with graceful RGBA8 fallback
 * - Camera-reprojected Luminous Trail Persistence ping-pong buffer (emissive layer only)
 * - 5-level Dual-Kawase Bloom pyramid (bright-pass + progressive downsample/upsample)
 * - Screen-space Shockwave Refraction Distortion (up to 4 simultaneous waves)
 * - Radial RGB Chromatic Aberration bursts + ACES Filmic Tonemapping
 */

export const MAX_SHOCKWAVE_DISTORTIONS = 4;
const BLOOM_MIP_COUNT = 5; // 1/2, 1/4, 1/8, 1/16, 1/32

export interface PostProcessState {
  readonly enabled: boolean;
  readonly isHdr: boolean;
  readonly width: number;
  readonly height: number;
  readonly activeDistortions: number;
  readonly chroma: number;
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

// Camera-reprojected exponential-decay luminous trail accumulation (emissive-only)
const TRAIL_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_prevTrail;
uniform sampler2D u_emissive;
uniform vec2 u_camShiftUv;
uniform float u_decay;
uniform float u_emissiveGain;
uniform float u_subFloor;

vec3 safeRgb(vec3 c) {
  return vec3(
    (isnan(c.r) || isinf(c.r)) ? 0.0 : max(c.r, 0.0),
    (isnan(c.g) || isinf(c.g)) ? 0.0 : max(c.g, 0.0),
    (isnan(c.b) || isinf(c.b)) ? 0.0 : max(c.b, 0.0)
  );
}

void main() {
  vec2 prevUv = v_uv + u_camShiftUv;
  vec3 prev = vec3(0.0);
  if (prevUv.x >= 0.001 && prevUv.x <= 0.999 && prevUv.y >= 0.001 && prevUv.y <= 0.999) {
    prev = safeRgb(texture(u_prevTrail, prevUv).rgb);
    prev = max(prev * u_decay - vec3(u_subFloor), vec3(0.0));
  }
  vec3 curr = safeRgb(texture(u_emissive, v_uv).rgb);
  // Blend freshly emitted neon light smoothly into afterglow trail without unbounded HDR runaway
  vec3 outCol = min(prev + curr * u_emissiveGain, vec3(4.2));
  fragColor = vec4(outCol, 1.0);
}
`;

// Soft-knee bright-pass extraction combining scene highlights, emissive FX, and glowing trails
const BRIGHT_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_scene;
uniform sampler2D u_emissive;
uniform sampler2D u_trail;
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
  vec3 trailCol = safeRgb(texture(u_trail, v_uv).rgb);

  // Soft-knee extraction on opaque scene so dark backgrounds stay ink-deep while bright edges/cores bloom
  float sLum = max(sceneCol.r, max(sceneCol.g, sceneCol.b));
  float soft = sLum - u_threshold + u_knee;
  soft = clamp(soft, 0.0, 2.0 * u_knee);
  soft = (soft * soft) / max(4.0 * u_knee, 0.0001);
  float sContrib = max(soft, sLum - u_threshold) / max(sLum, 0.0001);
  vec3 sceneBright = sceneCol * clamp(sContrib, 0.0, 1.2);

  // Emissive FX and luminous trails feed bloom cleanly with gentle knee so tiny dark noise doesn't wash out
  float eLum = max(emisCol.r, max(emisCol.g, emisCol.b));
  float eWeight = smoothstep(0.04, 0.24, eLum);
  vec3 emisBright = emisCol * (0.95 * eWeight);

  float tLum = max(trailCol.r, max(trailCol.g, trailCol.b));
  float tWeight = smoothstep(0.05, 0.28, tLum);
  vec3 trailBright = trailCol * (0.48 * tWeight);

  // Clamp extreme fireflies to keep bloom halos lush and clean
  vec3 bloomSeed = min(sceneBright + emisBright + trailBright, vec3(6.0));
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

// Dual-Kawase 8-tap upsample + progressive mip combine pass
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

// Final Screen Composite: Shockwave Refraction Distortion + Radial RGB Chromatic Aberration + ACES Filmic Tonemapping
const POST_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_scene;
uniform sampler2D u_emissive;
uniform sampler2D u_trail;
uniform sampler2D u_bloom;

uniform vec4 u_shockwaves[${MAX_SHOCKWAVE_DISTORTIONS}]; // xy=uv center, z=radius, w=strength
uniform float u_aspect;
uniform float u_chroma;
uniform float u_bloomStrength;
uniform float u_trailStrength;
uniform float u_exposure;
uniform float u_time;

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

vec3 sampleHdr(vec2 uv) {
  vec2 cUv = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 s = safeRgb(texture(u_scene, cUv).rgb);
  vec3 e = safeRgb(texture(u_emissive, cUv).rgb);
  vec3 t = safeRgb(texture(u_trail, cUv).rgb);
  vec3 b = safeRgb(texture(u_bloom, cUv).rgb);
  return s + e * 1.08 + t * u_trailStrength + b * u_bloomStrength;
}

void main() {
  // 1. Multi-ring Shockwave Space-Refraction Distortion
  vec2 totalDistort = vec2(0.0);
  float ringPrism = 0.0;
  float ringRimHighlight = 0.0;

  for (int i = 0; i < ${MAX_SHOCKWAVE_DISTORTIONS}; i++) {
    vec4 sw = u_shockwaves[i];
    if (sw.w <= 0.0001) continue;
    vec2 diff = v_uv - sw.xy;
    vec2 diffAspect = vec2(diff.x * u_aspect, diff.y);
    float dist = length(diffAspect);
    float band = 0.038 + sw.z * 0.14;
    float delta = dist - sw.z;
    float normD = delta / max(band, 0.001);
    float env = exp(-(normD * normD) * 2.2);
    if (env > 0.002 && dist > 0.0005) {
      vec2 dir = diffAspect / dist;
      float lensWave = sin(clamp(normD, -1.0, 1.0) * 3.14159265);
      vec2 disp = dir * (lensWave * env * sw.w);
      totalDistort += vec2(disp.x / u_aspect, disp.y);
      ringPrism += env * sw.w;
      ringRimHighlight += env * env * sw.w;
    }
  }

  vec2 uv = clamp(v_uv + totalDistort, vec2(0.001), vec2(0.999));

  // 2. Radial RGB Chromatic Aberration (fast single-tap when idle)
  float totalChroma = u_chroma + ringPrism * 0.24;
  vec3 hdr;
  if (totalChroma > 0.00025) {
    vec2 rad = v_uv - vec2(0.5);
    float radLen = length(rad);
    vec2 chromaOff = rad * (totalChroma * (0.55 + radLen * 1.18)) + totalDistort * 0.35;
    vec3 cR = sampleHdr(uv + chromaOff);
    vec3 cG = sampleHdr(uv);
    vec3 cB = sampleHdr(uv - chromaOff);
    hdr = vec3(cR.r, cG.g, cB.b);
  } else {
    hdr = sampleHdr(uv);
  }

  // Subtle crystalline refraction shimmer along active shockwave crests
  if (ringRimHighlight > 0.0002) {
    float shimmer = 0.78 + 0.22 * sin(u_time * 24.0 + (v_uv.x + v_uv.y) * 18.0);
    hdr += vec3(0.45, 0.82, 1.0) * (ringRimHighlight * 2.2 * shimmer);
  }

  // 3. White-hot incandescent shoulder on intense overlapping HDR cores
  float maxChan = max(hdr.r, max(hdr.g, hdr.b));
  if (maxChan > 1.38) {
    float whiteMix = clamp((maxChan - 1.38) * 0.23, 0.0, 0.65);
    hdr = mix(hdr, vec3(maxChan), whiteMix);
  }

  // 4. ACES Filmic Tonemapping + Crisp Contrast Polish
  vec3 mapped = acesFilm(hdr * u_exposure);
  mapped = mix(mapped, smoothstep(0.0, 1.0, mapped), 0.12);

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

  private readonly trailProgram: WebGLProgram;
  private readonly brightProgram: WebGLProgram;
  private readonly downProgram: WebGLProgram;
  private readonly upProgram: WebGLProgram;
  private readonly postProgram: WebGLProgram;

  private readonly trailLoc: {
    prevTrail: WebGLUniformLocation | null;
    emissive: WebGLUniformLocation | null;
    camShiftUv: WebGLUniformLocation | null;
    decay: WebGLUniformLocation | null;
    emissiveGain: WebGLUniformLocation | null;
    subFloor: WebGLUniformLocation | null;
  };
  private readonly brightLoc: {
    scene: WebGLUniformLocation | null;
    emissive: WebGLUniformLocation | null;
    trail: WebGLUniformLocation | null;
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
  private readonly postLoc: {
    scene: WebGLUniformLocation | null;
    emissive: WebGLUniformLocation | null;
    trail: WebGLUniformLocation | null;
    bloom: WebGLUniformLocation | null;
    shockwaves: WebGLUniformLocation | null;
    aspect: WebGLUniformLocation | null;
    chroma: WebGLUniformLocation | null;
    bloomStrength: WebGLUniformLocation | null;
    trailStrength: WebGLUniformLocation | null;
    exposure: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
  };

  private internalFormat: number;
  private texType: number;
  private hdrSupported = false;
  private enabled = false;

  private width = 0;
  private height = 0;

  private sceneTarget: RenderTarget | null = null;
  private emissiveTarget: RenderTarget | null = null;
  private trailTargets: [RenderTarget | null, RenderTarget | null] = [null, null];
  private trailReadIdx = 0;
  private readonly downTargets: (RenderTarget | null)[] = new Array(BLOOM_MIP_COUNT).fill(null);
  private readonly upTargets: (RenderTarget | null)[] = new Array(BLOOM_MIP_COUNT - 1).fill(null);

  // Pre-allocated shockwave refraction distortion pool (zero per-frame allocations)
  private readonly swUvX = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS);
  private readonly swUvY = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS);
  private readonly swMaxRadius = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS);
  private readonly swStrength = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS);
  private readonly swAge = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS);
  private readonly swDuration = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS);
  private readonly swUniformData = new Float32Array(MAX_SHOCKWAVE_DISTORTIONS * 4);

  private chroma = 0;
  private activeDistortionCount = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;

    // Auto-detect HDR float/half-float render target support without ever crashing
    const extColorFloat = gl.getExtension('EXT_color_buffer_float');
    const extColorHalfFloat = gl.getExtension('EXT_color_buffer_half_float');
    // Request float linear filtering opportunistically for maximum driver compatibility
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

    this.trailProgram = linkPostProgram(gl, POST_VERT, TRAIL_FRAG);
    this.brightProgram = linkPostProgram(gl, POST_VERT, BRIGHT_FRAG);
    this.downProgram = linkPostProgram(gl, POST_VERT, KAWASE_DOWN_FRAG);
    this.upProgram = linkPostProgram(gl, POST_VERT, KAWASE_UP_FRAG);
    this.postProgram = linkPostProgram(gl, POST_VERT, POST_FRAG);

    this.trailLoc = {
      prevTrail: gl.getUniformLocation(this.trailProgram, 'u_prevTrail'),
      emissive: gl.getUniformLocation(this.trailProgram, 'u_emissive'),
      camShiftUv: gl.getUniformLocation(this.trailProgram, 'u_camShiftUv'),
      decay: gl.getUniformLocation(this.trailProgram, 'u_decay'),
      emissiveGain: gl.getUniformLocation(this.trailProgram, 'u_emissiveGain'),
      subFloor: gl.getUniformLocation(this.trailProgram, 'u_subFloor'),
    };
    this.brightLoc = {
      scene: gl.getUniformLocation(this.brightProgram, 'u_scene'),
      emissive: gl.getUniformLocation(this.brightProgram, 'u_emissive'),
      trail: gl.getUniformLocation(this.brightProgram, 'u_trail'),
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
    this.postLoc = {
      scene: gl.getUniformLocation(this.postProgram, 'u_scene'),
      emissive: gl.getUniformLocation(this.postProgram, 'u_emissive'),
      trail: gl.getUniformLocation(this.postProgram, 'u_trail'),
      bloom: gl.getUniformLocation(this.postProgram, 'u_bloom'),
      shockwaves: gl.getUniformLocation(this.postProgram, 'u_shockwaves[0]'),
      aspect: gl.getUniformLocation(this.postProgram, 'u_aspect'),
      chroma: gl.getUniformLocation(this.postProgram, 'u_chroma'),
      bloomStrength: gl.getUniformLocation(this.postProgram, 'u_bloomStrength'),
      trailStrength: gl.getUniformLocation(this.postProgram, 'u_trailStrength'),
      exposure: gl.getUniformLocation(this.postProgram, 'u_exposure'),
      time: gl.getUniformLocation(this.postProgram, 'u_time'),
    };
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get isHdr(): boolean {
    return this.hdrSupported;
  }

  getState(): PostProcessState {
    return {
      enabled: this.enabled,
      isHdr: this.hdrSupported,
      width: this.width,
      height: this.height,
      activeDistortions: this.activeDistortionCount,
      chroma: this.chroma,
    };
  }

  private destroyAllTargets(): void {
    const gl = this.gl;
    destroyTarget(gl, this.sceneTarget);
    destroyTarget(gl, this.emissiveTarget);
    destroyTarget(gl, this.trailTargets[0]);
    destroyTarget(gl, this.trailTargets[1]);
    this.sceneTarget = null;
    this.emissiveTarget = null;
    this.trailTargets[0] = null;
    this.trailTargets[1] = null;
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
    const trail0 = createTarget(gl, w, h, internalFormat, type);
    const trail1 = createTarget(gl, w, h, internalFormat, type);
    if (!scene || !emissive || !trail0 || !trail1) {
      destroyTarget(gl, scene);
      destroyTarget(gl, emissive);
      destroyTarget(gl, trail0);
      destroyTarget(gl, trail1);
      return false;
    }

    this.sceneTarget = scene;
    this.emissiveTarget = emissive;
    this.trailTargets[0] = trail0;
    this.trailTargets[1] = trail1;

    // Allocate 5-level Dual-Kawase mip pyramid (1/2, 1/4, 1/8, 1/16, 1/32)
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

    // Upsample targets match downTargets[0..BLOOM_MIP_COUNT-2]
    for (let i = 0; i < BLOOM_MIP_COUNT - 1; i++) {
      const ref = this.downTargets[i]!;
      const ut = createTarget(gl, ref.width, ref.height, internalFormat, type);
      if (!ut) {
        this.destroyAllTargets();
        return false;
      }
      this.upTargets[i] = ut;
    }

    // Clear trail ping-pong buffers to pure black initially
    gl.clearColor(0, 0, 0, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, trail0.fbo);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, trail1.fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return true;
  }

  resize(w: number, h: number): void {
    const pxW = Math.max(2, Math.round(w));
    const pxH = Math.max(2, Math.round(h));
    if (this.width === pxW && this.height === pxH && this.enabled) return;

    this.width = pxW;
    this.height = pxH;

    // Attempt configured HDR format first, gracefully degrade to RGBA8 if FBO completeness fails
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
    if (!this.enabled || !this.trailTargets[0] || !this.trailTargets[1]) return;
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 1);
    gl.viewport(0, 0, this.width, this.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.trailTargets[0].fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.trailTargets[1].fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /**
   * Bind the main HDR scene FBO (Pass 1 background + Pass 2 entities).
   */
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

  /**
   * Re-bind the main HDR scene FBO without clearing (e.g., crisp hero hull & non-trailing reticle).
   */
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

  /**
   * Bind & clear the dedicated HDR additive Emissive FBO (feeds trail persistence + HDR bloom).
   */
  beginEmissivePass(): void {
    const gl = this.gl;
    if (!this.enabled || !this.emissiveTarget) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.emissiveTarget.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /**
   * Spawn an expanding space-refraction shockwave ring in screen UV space.
   * uvX/uvY in [0, 1] (WebGL bottom-left origin), maxRadiusUv in screen-height units.
   */
  triggerShockwaveDistortion(uvX: number, uvY: number, maxRadiusUv: number, strength = 0.042): void {
    if (uvX < -0.35 || uvX > 1.35 || uvY < -0.35 || uvY > 1.35) return;

    // Avoid stacking duplicate rings at nearly identical coordinates on the same frame
    for (let i = 0; i < MAX_SHOCKWAVE_DISTORTIONS; i++) {
      if (this.swStrength[i] > 0 && this.swAge[i] < 0.04) {
        const dx = this.swUvX[i] - uvX;
        const dy = this.swUvY[i] - uvY;
        if (dx * dx + dy * dy < 0.0064) {
          this.swStrength[i] = Math.min(0.11, Math.max(this.swStrength[i], strength));
          this.swMaxRadius[i] = Math.max(this.swMaxRadius[i], maxRadiusUv);
          return;
        }
      }
    }

    // Pick first inactive slot, or recycle the oldest/most-faded wave
    let slot = -1;
    let bestScore = -1;
    for (let i = 0; i < MAX_SHOCKWAVE_DISTORTIONS; i++) {
      if (this.swStrength[i] <= 0.0001) {
        slot = i;
        break;
      }
      const progress = this.swAge[i] / Math.max(0.05, this.swDuration[i]);
      if (progress > bestScore) {
        bestScore = progress;
        slot = i;
      }
    }
    if (slot < 0) slot = 0;

    const clampedRad = Math.max(0.1, Math.min(1.15, maxRadiusUv));
    this.swUvX[slot] = uvX;
    this.swUvY[slot] = uvY;
    this.swMaxRadius[slot] = clampedRad;
    this.swStrength[slot] = Math.max(0.008, Math.min(0.11, strength));
    this.swAge[slot] = 0;
    this.swDuration[slot] = 0.36 + clampedRad * 0.42;
  }

  /**
   * Trigger a radial RGB chromatic aberration burst (0.004..0.015 typical; smoothly decays).
   */
  triggerChromaBurst(amount: number): void {
    if (amount <= 0) return;
    this.chroma = Math.min(0.022, Math.max(this.chroma, amount));
  }

  /**
   * Run Trail Persistence -> Bright-Pass -> 5-Level Dual-Kawase Bloom -> Screen Composite.
   * Optional camShiftUvX/Y keeps world-space luminous trails & refraction rings anchored during camera movement.
   */
  compositeToScreen(dt: number, time: number, camShiftUvX = 0, camShiftUvY = 0): void {
    const gl = this.gl;
    if (!this.enabled || !this.sceneTarget || !this.emissiveTarget) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      return;
    }

    const safeDt = Math.max(0, Math.min(0.05, dt));
    const trailRead = this.trailTargets[this.trailReadIdx]!;
    const trailWrite = this.trailTargets[1 - this.trailReadIdx]!;

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.quadVao);

    // 1. Luminous Trail Persistence Ping-Pong (skip decay when paused/frozen so frame stays clean)
    let activeTrailTex = trailRead.tex;
    if (safeDt > 0.00001) {
      // Smooth dt-normalized exponential decay (~0.84 per 60fps frame)
      const decay = Math.pow(0.84, safeDt * 60.0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, trailWrite.fbo);
      gl.viewport(0, 0, trailWrite.width, trailWrite.height);
      gl.useProgram(this.trailProgram);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, trailRead.tex);
      gl.uniform1i(this.trailLoc.prevTrail, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.emissiveTarget.tex);
      gl.uniform1i(this.trailLoc.emissive, 1);

      gl.uniform2f(this.trailLoc.camShiftUv, camShiftUvX, camShiftUvY);
      gl.uniform1f(this.trailLoc.decay, decay);
      gl.uniform1f(this.trailLoc.emissiveGain, 0.58);
      gl.uniform1f(this.trailLoc.subFloor, this.hdrSupported ? 0.0012 : 0.0035);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.trailReadIdx = 1 - this.trailReadIdx;
      activeTrailTex = trailWrite.tex;
    }

    // 2. Bright-Pass Extraction into Mip 0 (1/2 res)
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

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, activeTrailTex);
    gl.uniform1i(this.brightLoc.trail, 2);

    gl.uniform1f(this.brightLoc.threshold, this.hdrSupported ? 0.68 : 0.58);
    gl.uniform1f(this.brightLoc.knee, 0.38);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Dual-Kawase Progressive Downsample (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/32)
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
      gl.uniform1f(this.downLoc.offset, 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 4. Dual-Kawase Progressive Upsample (1/32 -> 1/16 -> 1/8 -> 1/4 -> 1/2)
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
      gl.uniform1f(this.upLoc.offset, 1.05);
      // Weight tight halo + wide atmospheric bloom harmoniously across levels
      gl.uniform1f(this.upLoc.highWeight, i === 0 ? 0.58 : 0.48);
      gl.uniform1f(this.upLoc.lowWeight, i === 0 ? 0.72 : 0.78);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      lowTarget = outTarget;
    }

    // 5. Update active shockwave refraction rings & chromatic aberration decay
    let activeCount = 0;
    for (let i = 0; i < MAX_SHOCKWAVE_DISTORTIONS; i++) {
      const base = i * 4;
      if (this.swStrength[i] > 0.0001) {
        if (safeDt > 0.00001) {
          this.swUvX[i] -= camShiftUvX;
          this.swUvY[i] -= camShiftUvY;
          this.swAge[i] += safeDt;
        }
        const progress = this.swAge[i] / Math.max(0.05, this.swDuration[i]);
        if (progress >= 1.0) {
          this.swStrength[i] = 0;
          this.swUniformData[base] = 0;
          this.swUniformData[base + 1] = 0;
          this.swUniformData[base + 2] = 0;
          this.swUniformData[base + 3] = 0;
        } else {
          const inv = 1.0 - progress;
          const easeOut = 1.0 - inv * inv;
          const currRad = 0.014 + this.swMaxRadius[i] * easeOut;
          const currStr = this.swStrength[i] * inv * (0.45 + 0.55 * inv);
          this.swUniformData[base] = this.swUvX[i];
          this.swUniformData[base + 1] = this.swUvY[i];
          this.swUniformData[base + 2] = currRad;
          this.swUniformData[base + 3] = currStr;
          activeCount++;
        }
      } else {
        this.swUniformData[base + 3] = 0;
      }
    }
    this.activeDistortionCount = activeCount;

    const currentChroma = this.chroma;
    if (safeDt > 0.00001 && this.chroma > 0) {
      this.chroma *= Math.exp(-9.5 * safeDt);
      if (this.chroma < 0.00015) this.chroma = 0;
    }

    // 6. Final Screen Composite Pass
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
    gl.bindTexture(gl.TEXTURE_2D, activeTrailTex);
    gl.uniform1i(this.postLoc.trail, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.upTargets[0]!.tex);
    gl.uniform1i(this.postLoc.bloom, 3);

    gl.uniform4fv(this.postLoc.shockwaves, this.swUniformData);
    gl.uniform1f(this.postLoc.aspect, this.width / Math.max(1, this.height));
    gl.uniform1f(this.postLoc.chroma, currentChroma);
    gl.uniform1f(this.postLoc.bloomStrength, this.hdrSupported ? 0.68 : 0.62);
    gl.uniform1f(this.postLoc.trailStrength, 0.36);
    gl.uniform1f(this.postLoc.exposure, this.hdrSupported ? 1.14 : 1.1);
    gl.uniform1f(this.postLoc.time, time);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Restore clean GL state for next frame
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.enable(gl.BLEND);
  }

  dispose(): void {
    const gl = this.gl;
    this.destroyAllTargets();
    gl.deleteVertexArray(this.quadVao);
    gl.deleteProgram(this.trailProgram);
    gl.deleteProgram(this.brightProgram);
    gl.deleteProgram(this.downProgram);
    gl.deleteProgram(this.upProgram);
    gl.deleteProgram(this.postProgram);
    this.enabled = false;
  }
}
