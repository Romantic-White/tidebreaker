/**
 * Crisp Multi-Pass WebGL2 HDR Post-Processing Pipeline for Prism Surge:
 * - Auto-detected RGBA16F HDR offscreen FBOs with graceful RGBA8 fallback
 * - Tight 3-level Dual-Kawase Bloom pyramid (1/2, 1/4, 1/8) with high soft-knee threshold
 *   for razor-sharp neon edges without foggy blobs or full-screen motion smear
 * - Rock-solid unwarped grid composition (anti-dizziness) + ACES Filmic Tonemapping
 */

export const MAX_SHOCKWAVE_DISTORTIONS = 4;
const BLOOM_MIP_COUNT = 3; // Tight 1/2, 1/4, 1/8 crisp glow pyramid (zero wide 1/16-1/32 fog)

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

// High-threshold soft-knee bright-pass extraction so ONLY true bright cores get tight crisp bloom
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
  vec3 combined = sceneCol + emisCol;

  float lum = max(combined.r, max(combined.g, combined.b));
  float soft = lum - u_threshold + u_knee;
  soft = clamp(soft, 0.0, 2.0 * u_knee);
  soft = (soft * soft) / max(4.0 * u_knee, 0.0001);
  float contrib = max(soft, lum - u_threshold) / max(lum, 0.0001);

  vec3 bloomSeed = min(combined * clamp(contrib, 0.0, 1.15), vec3(4.0));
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

// Dual-Kawase 8-tap upsample + tight mip combine pass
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

// Final Screen Composite: Rock-Solid Unwarped Sharp Scene + Crisp Tight Bloom + ACES Filmic Tonemapping
const POST_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_scene;
uniform sampler2D u_emissive;
uniform sampler2D u_bloom;
uniform float u_bloomStrength;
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
  vec3 s = safeRgb(texture(u_scene, v_uv).rgb);
  vec3 e = safeRgb(texture(u_emissive, v_uv).rgb);
  vec3 b = safeRgb(texture(u_bloom, v_uv).rgb);

  vec3 hdr = s + e + b * u_bloomStrength;

  // Controlled white-hot shoulder only on genuinely over-bright HDR overlaps
  float maxChan = max(hdr.r, max(hdr.g, hdr.b));
  if (maxChan > 1.55) {
    float whiteMix = clamp((maxChan - 1.55) * 0.2, 0.0, 0.52);
    hdr = mix(hdr, vec3(maxChan), whiteMix);
  }

  vec3 mapped = acesFilm(hdr * u_exposure);
  mapped = mix(mapped, smoothstep(0.0, 1.0, mapped), 0.1);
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
  private readonly postLoc: {
    scene: WebGLUniformLocation | null;
    emissive: WebGLUniformLocation | null;
    bloom: WebGLUniformLocation | null;
    bloomStrength: WebGLUniformLocation | null;
    exposure: WebGLUniformLocation | null;
  };

  private internalFormat: number;
  private texType: number;
  private hdrSupported = false;
  private enabled = false;

  private width = 0;
  private height = 0;

  private sceneTarget: RenderTarget | null = null;
  private emissiveTarget: RenderTarget | null = null;
  private readonly downTargets: (RenderTarget | null)[] = new Array(BLOOM_MIP_COUNT).fill(null);
  private readonly upTargets: (RenderTarget | null)[] = new Array(BLOOM_MIP_COUNT - 1).fill(null);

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
    this.postLoc = {
      scene: gl.getUniformLocation(this.postProgram, 'u_scene'),
      emissive: gl.getUniformLocation(this.postProgram, 'u_emissive'),
      bloom: gl.getUniformLocation(this.postProgram, 'u_bloom'),
      bloomStrength: gl.getUniformLocation(this.postProgram, 'u_bloomStrength'),
      exposure: gl.getUniformLocation(this.postProgram, 'u_exposure'),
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
      activeDistortions: 0,
      chroma: 0,
    };
  }

  private destroyAllTargets(): void {
    const gl = this.gl;
    destroyTarget(gl, this.sceneTarget);
    destroyTarget(gl, this.emissiveTarget);
    this.sceneTarget = null;
    this.emissiveTarget = null;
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

    // Allocate tight 3-level Dual-Kawase mip pyramid (1/2, 1/4, 1/8)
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

  /**
   * Retained for API compatibility (fullscreen inter-frame smear persistence is disabled for clarity).
   */
  clearTrails(): void {
    // Intentionally a no-op: geometric particles & ribbons render clean trails without frame smearing.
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
   * Re-bind the main HDR scene FBO without clearing (crisp hero craft & tactical indicators).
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
   * Bind & clear the dedicated HDR additive Emissive FBO.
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
   * Retained for API compatibility — full-screen UV warping is disabled so the arena grid stays rock-solid.
   */
  triggerShockwaveDistortion(_uvX: number, _uvY: number, _maxRadiusUv: number, _strength = 0): void {
    // Shockwaves render purely as razor-sharp geometric energy rings without warping the reference grid.
  }

  /**
   * Retained for API compatibility — RGB chromatic split is disabled to eliminate visual blur & eye strain.
   */
  triggerChromaBurst(_amount: number): void {
    // Disabled to preserve crisp neon edges during fast movement and impacts.
  }

  /**
   * Run High-Threshold Bright-Pass -> Tight 3-Level Dual-Kawase Bloom -> Sharp Unwarped Screen Composite.
   */
  compositeToScreen(_dt: number, _time: number, _camShiftUvX = 0, _camShiftUvY = 0): void {
    const gl = this.gl;
    if (!this.enabled || !this.sceneTarget || !this.emissiveTarget) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      return;
    }

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.quadVao);

    // 1. High-Threshold Soft-Knee Bright-Pass Extraction into Mip 0 (1/2 res)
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

    gl.uniform1f(this.brightLoc.threshold, this.hdrSupported ? 0.84 : 0.76);
    gl.uniform1f(this.brightLoc.knee, 0.22);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Dual-Kawase Downsample (1/2 -> 1/4 -> 1/8)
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
      gl.uniform1f(this.downLoc.offset, 0.85);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. Tight Dual-Kawase Upsample (1/8 -> 1/4 -> 1/2, heavily favoring sharp tight 1/2 & 1/4 glow)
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
      gl.uniform1f(this.upLoc.offset, 0.85);
      gl.uniform1f(this.upLoc.highWeight, i === 0 ? 0.78 : 0.72);
      gl.uniform1f(this.upLoc.lowWeight, i === 0 ? 0.32 : 0.28);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      lowTarget = outTarget;
    }

    // 4. Final Crisp Unwarped Screen Composite Pass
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

    gl.uniform1f(this.postLoc.bloomStrength, this.hdrSupported ? 0.34 : 0.3);
    gl.uniform1f(this.postLoc.exposure, this.hdrSupported ? 1.14 : 1.1);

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
    gl.deleteProgram(this.postProgram);
    this.enabled = false;
  }
}
