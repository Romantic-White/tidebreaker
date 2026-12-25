import { ThemePalette } from '../config/themes.ts';
import {
  BULLET_PIERCE,
  ENEMY_CORE,
  ENEMY_FAST,
  ENEMY_HEAVY,
  ENEMY_MITE,
  ENEMY_PULSE,
  ENEMY_SPLITTER,
  FLAG_INFECTED,
  PARTICLE_GLOW,
  PARTICLE_SPARK,
} from '../sim/pools.ts';
import { ARENA_RADIUS, GameSimulation, InputState } from '../sim/simulation.ts';
import { IRenderer } from './renderer.ts';

const MAX_INSTANCES = 48000;
const FLOATS_PER_INSTANCE = 12; // posSize(4) + rotShapeParamFlash(4) + rgba(4)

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
uniform vec4 u_bgInner;
uniform vec4 u_bgOuter;
uniform vec4 u_gridColor;
uniform vec4 u_boundaryColor;
uniform vec4 u_overdriveColor;

void main() {
  // Screen-space vignette + world-space coordinates (Y down matches simulation)
  vec2 worldPos = u_camPos + vec2(v_ndc.x * u_viewHalf.x, -v_ndc.y * u_viewHalf.y);
  float screenR = length(v_ndc * vec2(1.0, u_viewHalf.y / max(u_viewHalf.x, 1.0)));
  vec3 col = mix(u_bgInner.rgb, u_bgOuter.rgb, clamp(screenR * 1.15, 0.0, 1.0));

  float distOrigin = length(worldPos);

  // Theme-specific subtle geometric field
  if (u_styleMode < 0.5) {
    // 01 BLOOM: Luminous dot matrix + pulsing crimson rings
    vec2 cell = fract(worldPos / 90.0) - 0.5;
    float dotMask = smoothstep(0.085, 0.02, length(cell));
    float ringWave = sin(distOrigin * 0.015 - u_time * 1.4) * 0.5 + 0.5;
    col += u_gridColor.rgb * u_gridColor.a * (dotMask * 0.72 + pow(ringWave, 8.0) * 0.35);
  } else if (u_styleMode < 1.5) {
    // 02 CORONA: Solar corona arcs + subtle radial rays
    float ang = atan(worldPos.y, worldPos.x);
    float rays = pow(abs(sin(ang * 12.0 + u_time * 0.12)), 14.0) * 0.32;
    float rings = smoothstep(0.96, 1.0, cos(distOrigin * 0.022));
    col += u_gridColor.rgb * u_gridColor.a * (rays + rings * 0.65);
  } else if (u_styleMode < 2.5) {
    // 03 UMBRA: Golden eclipse concentric rings + fine meridian axes
    float ringDist = abs(fract(distOrigin / 260.0 + 0.5) - 0.5) * 260.0;
    float eclipseRings = smoothstep(2.6, 0.4, ringDist);
    float axisLine = smoothstep(2.2, 0.3, min(abs(worldPos.x), abs(worldPos.y))) * 0.45;
    col += u_gridColor.rgb * u_gridColor.a * (eclipseRings * 0.85 + axisLine);
  } else {
    // 04 FIBRE: Woven geometric fibre lattice + deep sonar rings
    vec2 g = abs(fract(worldPos / 120.0 + 0.5) - 0.5) * 120.0;
    float gridLine = smoothstep(1.8, 0.3, min(g.x, g.y));
    float sonar = smoothstep(3.0, 0.4, abs(fract(distOrigin / 420.0 + 0.5) - 0.5) * 420.0);
    col += u_gridColor.rgb * u_gridColor.a * (gridLine * 0.52 + sonar * 0.48);
  }

  // Pulsing Arena Boundary Aura
  float edgeDelta = distOrigin - u_arenaRadius;
  float pulse = 0.8 + 0.2 * sin(u_time * 3.2);
  float rimGlow = exp(-abs(edgeDelta) * 0.014) * 0.62 * pulse;
  float rimCore = smoothstep(5.0, 0.6, abs(edgeDelta)) * 1.15;
  col += u_boundaryColor.rgb * (rimGlow + rimCore);

  // Darken outside the arena perimeter
  if (edgeDelta > 0.0) {
    float outside = clamp(edgeDelta / 220.0, 0.0, 0.82);
    col *= (1.0 - outside * 0.65);
  }

  // Overdrive edge vignette pulse
  if (u_overdrive > 0.001) {
    float edgeVignette = smoothstep(0.55, 1.38, length(v_ndc));
    float odPulse = 0.65 + 0.35 * sin(u_time * 8.0);
    col += u_overdriveColor.rgb * edgeVignette * u_overdrive * 0.34 * odPulse;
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

out vec4 fragColor;

void main() {
  float shape = v_meta.x;
  float param = v_meta.y;
  float flash = v_meta.z;

  if (shape < 0.5) {
    // 0: Rotated Neon Geometric Square (solid glow or UMBRA hollow wireframe if param < 0)
    vec2 a = abs(v_uv);
    float edge = max(a.x, a.y);
    if (edge > 1.0) discard;

    if (param < 0.0) {
      // Crisp hollow wireframe square (UMBRA mode)
      float borderW = clamp(-param, 0.1, 0.34);
      float outer = smoothstep(1.0, 0.88, edge);
      float inner = smoothstep(1.0 - borderW, 1.0 - borderW - 0.09, edge);
      float frame = outer * (1.0 - inner);
      float fill = inner * 0.14;
      vec3 c = mix(v_color.rgb, vec3(1.0), flash * 0.85);
      float alpha = v_color.a * clamp(frame * 1.15 + fill + flash * 0.5 * outer, 0.0, 1.0);
      if (alpha < 0.02) discard;
      fragColor = vec4(c * (1.12 + frame * 0.45), alpha);
    } else {
      // Luminous bordered neon square with rich jewel-like inner depth
      float border = smoothstep(0.64, 0.9, edge);
      float innerCore = 0.58 + 0.42 * border;
      vec3 c = v_color.rgb * innerCore + v_color.rgb * border * 0.42 + vec3(1.0) * border * 0.18;
      c = mix(c, vec3(1.0), flash * 0.85);
      float alpha = v_color.a * smoothstep(1.0, 0.86, edge);
      fragColor = vec4(c, alpha);
    }
    return;
  }

  if (shape < 1.5) {
    // 1: Contagion-Infected Square (blazing neon square + pulsing inner diamond)
    vec2 a = abs(v_uv);
    float edge = max(a.x, a.y);
    if (edge > 1.0) discard;
    float diamond = a.x + a.y;
    float border = smoothstep(0.62, 0.94, edge);
    float coreMarker = smoothstep(0.76, 0.42, diamond);
    vec3 c = v_color.rgb * (0.75 + border * 0.65) + vec3(1.0, 0.86, 0.96) * coreMarker * (0.65 + param * 0.35);
    c = mix(c, vec3(1.0), flash * 0.6);
    float alpha = v_color.a * smoothstep(1.0, 0.88, edge);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape < 2.5) {
    // 2: Bold Luminous Plasma Bolt / Piercing Beam Streak
    vec2 a = abs(v_uv);
    // Rounded lance silhouette: full body width with clean tapered tip & tail
    float taper = pow(max(0.0, 1.0 - pow(a.x, 2.8)), 0.55);
    float halfW = max(0.08, taper);
    float distY = a.y / halfW;
    if (distY > 1.0 || a.x > 1.0) discard;
    float outerHalo = pow(1.0 - distY, 1.35) * (1.0 - a.x * 0.16);
    float body = smoothstep(0.86, 0.28, distY) * (1.0 - a.x * 0.12);
    float core = smoothstep(0.56, 0.08, distY) * (1.0 - a.x * 0.22);
    vec3 c = v_color.rgb * (outerHalo * 1.15 + body * 0.55) + vec3(1.0) * core * 1.05;
    float alpha = v_color.a * clamp(outerHalo * 0.85 + body * 0.45, 0.0, 1.0);
    fragColor = vec4(c, alpha);
    return;
  }

  if (shape < 3.5) {
    // 3: Crisp Anti-Aliased Ring / Shockwave
    float r = length(v_uv);
    if (r > 1.0) discard;
    float thickness = clamp(param, 0.03, 0.45);
    float innerEdge = 1.0 - thickness;
    float band = smoothstep(innerEdge - 0.06, innerEdge + 0.02, r) * smoothstep(1.0, 0.94, r);
    float softInner = smoothstep(innerEdge - 0.28, innerEdge, r) * (1.0 - smoothstep(innerEdge, 1.0, r)) * 0.3;
    float alpha = v_color.a * (band + softInner);
    if (alpha < 0.01) discard;
    fragColor = vec4(v_color.rgb * (1.1 + band * 0.45), alpha);
    return;
  }

  if (shape < 4.5) {
    // 4: Neon Chevron Arrow Ship (points along +X)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    // Outer triangle: tip at (+1, 0), wings at (-0.95, +-0.85)
    float outer = (x + 0.95) * 0.44 + ay - 0.85;
    float backCap = smoothstep(-0.98, -0.92, x);
    // Sleek V-notch carved from the rear center (-0.22, 0) to wingtips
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
    // 5: Orbiting Plasma Blade / Diamond Crystal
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
    float g = pow(1.0 - r, 2.2);
    fragColor = vec4(v_color.rgb, v_color.a * g);
    return;
  }

  if (shape < 7.5) {
    // 7: Sharp Dart Triangle (锋刃三角, points along +X)
    float x = v_uv.x;
    float ay = abs(v_uv.y);
    // Tip at (+0.96, 0), sleek rear wings at (-0.88, +-0.82)
    float side = (x + 0.88) * 0.445 + ay - 0.82;
    float rear = -0.86 - x;
    float d = max(side, rear);
    if (d > 0.0) discard;
    float edgeDist = -d;
    if (param < 0.0) {
      float borderW = clamp(-param, 0.14, 0.36);
      float frame = smoothstep(0.0, 0.06, edgeDist) * (1.0 - smoothstep(borderW - 0.04, borderW + 0.04, edgeDist));
      float fill = 0.14 * smoothstep(0.0, 0.08, edgeDist);
      vec3 c = mix(v_color.rgb, vec3(1.0), flash * 0.85);
      fragColor = vec4(c * (1.15 + frame * 0.5), v_color.a * clamp(frame * 1.15 + fill, 0.0, 1.0));
    } else {
      float border = 1.0 - smoothstep(0.04, 0.22, edgeDist);
      float nose = smoothstep(0.2, 0.9, x);
      vec3 c = v_color.rgb * (0.62 + 0.45 * border) + vec3(1.0) * (border * 0.24 + nose * 0.25);
      c = mix(c, vec3(1.0), flash * 0.85);
      float alpha = v_color.a * smoothstep(0.0, 0.07, edgeDist);
      fragColor = vec4(c, alpha);
    }
    return;
  }

  if (shape < 8.5) {
    // 8: Armored Hexagon (重甲六棱)
    vec2 a = abs(v_uv);
    float hex = max(a.x * 0.8660254 + a.y * 0.5, a.y);
    if (hex > 0.94) discard;
    float normHex = hex / 0.94;
    if (param < 0.0) {
      float borderW = clamp(-param, 0.14, 0.34);
      float outer = smoothstep(1.0, 0.9, normHex);
      float inner = smoothstep(1.0 - borderW, 1.0 - borderW - 0.08, normHex);
      float frame = outer * (1.0 - inner);
      float coreHex = smoothstep(0.48, 0.4, normHex) * (1.0 - smoothstep(0.32, 0.24, normHex)) * 0.75;
      vec3 c = mix(v_color.rgb, vec3(1.0), flash * 0.85);
      fragColor = vec4(c * (1.12 + frame * 0.48), v_color.a * clamp(frame * 1.15 + coreHex + inner * 0.14, 0.0, 1.0));
    } else {
      float outerBorder = smoothstep(0.66, 0.9, normHex);
      float innerRing = smoothstep(0.46, 0.52, normHex) * (1.0 - smoothstep(0.55, 0.61, normHex));
      float centerCore = smoothstep(0.36, 0.14, normHex);
      vec3 c = v_color.rgb * (0.48 + outerBorder * 0.65 + innerRing * 0.45) + vec3(1.0) * (outerBorder * 0.22 + centerCore * 0.26);
      c = mix(c, vec3(1.0), flash * 0.85);
      float alpha = v_color.a * smoothstep(1.0, 0.88, normHex);
      fragColor = vec4(c, alpha);
    }
    return;
  }

  if (shape < 9.5) {
    // 9: Faceted Splitter Diamond (裂变菱晶)
    vec2 a = abs(v_uv);
    float d = a.x * 0.84 + a.y * 1.12;
    if (d > 1.0) discard;
    float crossLine = min(smoothstep(0.11, 0.02, a.x), smoothstep(0.65, 0.1, a.y))
                    + min(smoothstep(0.11, 0.02, a.y), smoothstep(0.55, 0.1, a.x));
    if (param < 0.0) {
      float borderW = clamp(-param, 0.14, 0.34);
      float outer = smoothstep(1.0, 0.88, d);
      float inner = smoothstep(1.0 - borderW, 1.0 - borderW - 0.08, d);
      float frame = outer * (1.0 - inner);
      vec3 c = mix(v_color.rgb, vec3(1.0), flash * 0.85 + crossLine * 0.35);
      fragColor = vec4(c * (1.15 + frame * 0.45), v_color.a * clamp(frame * 1.15 + crossLine * 0.55 + inner * 0.14, 0.0, 1.0));
    } else {
      float border = smoothstep(0.64, 0.9, d);
      float core = smoothstep(0.42, 0.1, d);
      vec3 c = v_color.rgb * (0.56 + border * 0.55) + vec3(1.0) * (core * 0.42 + crossLine * 0.35 + border * 0.2);
      c = mix(c, vec3(1.0), flash * 0.85);
      float alpha = v_color.a * smoothstep(1.0, 0.86, d);
      fragColor = vec4(c, alpha);
    }
    return;
  }

  // 10: Pulse Ring Orb (脉动圆环)
  float pr = length(v_uv);
  if (pr > 1.0) discard;
  float pulseAmt = abs(param);
  float ringBand = smoothstep(0.58, 0.72, pr) * smoothstep(1.0, 0.88, pr);
  float nucleusR = 0.34 + 0.14 * pulseAmt;
  float nucleus = smoothstep(nucleusR + 0.08, nucleusR - 0.1, pr);
  float hollowFill = (param < 0.0 ? 0.08 : 0.22) * smoothstep(1.0, 0.6, pr);
  vec3 pc = v_color.rgb * (0.72 + ringBand * 0.75) + vec3(1.0) * (nucleus * (0.55 + 0.35 * pulseAmt) + ringBand * 0.22);
  pc = mix(pc, vec3(1.0), flash * 0.85);
  float pAlpha = v_color.a * clamp(ringBand * 1.1 + nucleus * 0.92 + hollowFill, 0.0, 1.0);
  if (pAlpha < 0.02) discard;
  fragColor = vec4(pc, pAlpha);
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

  private readonly bgProgram: WebGLProgram;
  private readonly bgVao: WebGLVertexArrayObject;
  private readonly bgLoc: {
    camPos: WebGLUniformLocation | null;
    viewHalf: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    arenaRadius: WebGLUniformLocation | null;
    overdrive: WebGLUniformLocation | null;
    styleMode: WebGLUniformLocation | null;
    bgInner: WebGLUniformLocation | null;
    bgOuter: WebGLUniformLocation | null;
    gridColor: WebGLUniformLocation | null;
    boundaryColor: WebGLUniformLocation | null;
    overdriveColor: WebGLUniformLocation | null;
  };

  private readonly instProgram: WebGLProgram;
  private readonly instVao: WebGLVertexArrayObject;
  private readonly quadVbo: WebGLBuffer;
  private readonly instVbo: WebGLBuffer;
  private readonly instLoc: {
    camPos: WebGLUniformLocation | null;
    invViewHalf: WebGLUniformLocation | null;
  };

  // Single pre-allocated typed array shared across passes (zero per-frame allocations)
  private readonly instanceData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INSTANCE);
  private instanceCount = 0;

  private cssWidth = 1280;
  private cssHeight = 720;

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
      bgInner: gl.getUniformLocation(this.bgProgram, 'u_bgInner'),
      bgOuter: gl.getUniformLocation(this.bgProgram, 'u_bgOuter'),
      gridColor: gl.getUniformLocation(this.bgProgram, 'u_gridColor'),
      boundaryColor: gl.getUniformLocation(this.bgProgram, 'u_boundaryColor'),
      overdriveColor: gl.getUniformLocation(this.bgProgram, 'u_overdriveColor'),
    };

    this.instProgram = linkProgram(gl, INST_VERT, INST_FRAG);
    this.instLoc = {
      camPos: gl.getUniformLocation(this.instProgram, 'u_camPos'),
      invViewHalf: gl.getUniformLocation(this.instProgram, 'u_invViewHalf'),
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
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);
    const pxW = Math.max(1, Math.round(this.cssWidth * dpr));
    const pxH = Math.max(1, Math.round(this.cssHeight * dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.gl.viewport(0, 0, pxW, pxH);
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
    d[o++] = r;
    d[o++] = g;
    d[o++] = b;
    d[o] = a;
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

    gl.bindVertexArray(this.instVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData, 0, count * FLOATS_PER_INSTANCE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

    this.instanceCount = 0;
  }

  render(sim: GameSimulation, theme: ThemePalette, input: InputState): void {
    const gl = this.gl;
    const halfW = this.cssWidth * 0.5;
    const halfH = this.cssHeight * 0.5;
    sim.viewHalfW = halfW;
    sim.viewHalfH = halfH;

    const camX = sim.camX + sim.shakeOffsetX;
    const camY = sim.camY + sim.shakeOffsetY;
    const invHalfW = 1 / halfW;
    const invHalfH = 1 / halfH;

    // Pass 1: Background & Arena Perimeter
    gl.disable(gl.BLEND);
    gl.useProgram(this.bgProgram);
    gl.bindVertexArray(this.bgVao);
    gl.uniform2f(this.bgLoc.camPos, camX, camY);
    gl.uniform2f(this.bgLoc.viewHalf, halfW, halfH);
    gl.uniform1f(this.bgLoc.time, sim.simTime);
    gl.uniform1f(this.bgLoc.arenaRadius, ARENA_RADIUS);
    gl.uniform1f(this.bgLoc.overdrive, sim.overdriveActive ? 1.0 : 0.0);
    gl.uniform1f(this.bgLoc.styleMode, theme.styleMode);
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
    gl.uniform4f(
      this.bgLoc.overdriveColor,
      theme.overdriveAura[0],
      theme.overdriveAura[1],
      theme.overdriveAura[2],
      1.0,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);

    // Viewport culling window
    const minX = camX - halfW - 96;
    const maxX = camX + halfW + 96;
    const minY = camY - halfH - 96;
    const maxY = camY + halfH + 96;

    // Pass 2: Alpha-blended Horde Squares & Armored Tide Cores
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

    const p1 = theme.enemyPrimary;
    const p2 = theme.enemySecondary;
    const ph = theme.enemyHeavy;
    const ps = theme.enemySplitter;
    const pp = theme.enemyPulse;
    const pi = theme.enemyInfected;
    const co = theme.coreOuter;
    const ci = theme.coreInner;
    const wireParam = theme.wireframeEnemies ? -0.18 : 0.0;
    const pulse = 0.5 + 0.5 * Math.sin(sim.simTime * 16.0);
    const orbPulse = 0.5 + 0.5 * Math.sin(sim.simTime * 7.5);

    for (let i = 0; i < eCount; i++) {
      const x = ex[i];
      const y = ey[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;

      const kind = ekind[i];
      const sz = esize[i];
      const flash = eflash[i];
      const infected = (eflags[i] & FLAG_INFECTED) !== 0;

      if (kind === ENEMY_CORE) {
        // Multi-layered armored rotating Tide Core
        const hpRatio = Math.max(0.05, e.hp[i] / e.maxHp[i]);
        // Outer protective ring
        this.pushInstance(x, y, sz * 2.45, sz * 2.45, 0, 3.0, 0.09, 0, co[0], co[1], co[2], 0.55);
        // Rotating outer hexagonal fortress armor
        this.pushInstance(x, y, sz * 1.7, sz * 1.7, eang[i], 8.0, -0.18, flash, co[0], co[1], co[2], 0.98);
        // Counter-rotating inner fortress square
        this.pushInstance(
          x,
          y,
          sz * 1.02,
          sz * 1.02,
          -eang[i] * 1.4,
          0.0,
          0.0,
          flash,
          ci[0],
          ci[1],
          ci[2],
          0.95,
        );
        // Health proportion inner crystal
        this.pushInstance(
          x,
          y,
          sz * 0.55 * (0.4 + 0.6 * hpRatio),
          sz * 0.55 * (0.4 + 0.6 * hpRatio),
          eang[i] * 2.2,
          5.0,
          0.0,
          flash,
          ci[0],
          ci[1],
          ci[2],
          1.0,
        );
        continue;
      }

      if (kind === ENEMY_FAST) {
        // 锋刃三角 (Dart Triangle): elongated sleek triangle pointing along velocity
        const col = infected ? pi : p2;
        const dartFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.45,
          sz * 1.02,
          eang[i],
          7.0,
          theme.wireframeEnemies && !infected ? -0.22 : 0.0,
          dartFlash,
          col[0],
          col[1],
          col[2],
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_HEAVY) {
        // 重甲六棱 (Hex Bastion): chunky armored hexagon
        const col = infected ? pi : ph;
        const hexFlash = infected ? Math.max(flash, 0.22 + pulse * 0.32) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.15,
          sz * 1.15,
          eang[i],
          8.0,
          theme.wireframeEnemies && !infected ? -0.24 : 0.0,
          hexFlash,
          col[0],
          col[1],
          col[2],
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_SPLITTER) {
        // 裂变菱晶 (Splitter Diamond): radiant faceted diamond
        const col = infected ? pi : ps;
        const spFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        this.pushInstance(
          x,
          y,
          sz * 1.32,
          sz * 1.08,
          eang[i],
          9.0,
          theme.wireframeEnemies && !infected ? -0.22 : 0.0,
          spFlash,
          col[0],
          col[1],
          col[2],
          col[3],
        );
        continue;
      }

      if (kind === ENEMY_PULSE) {
        // 脉动圆环 (Pulse Orb): glowing circular ring + pulsing nucleus
        const col = infected ? pi : pp;
        const pFlash = infected ? Math.max(flash, 0.25 + pulse * 0.35) : flash;
        const pParam = theme.wireframeEnemies && !infected ? -(0.35 + orbPulse * 0.65) : 0.35 + orbPulse * 0.65;
        this.pushInstance(x, y, sz * 1.16, sz * 1.16, eang[i], 10.0, pParam, pFlash, col[0], col[1], col[2], col[3]);
        continue;
      }

      if (infected) {
        this.pushInstance(x, y, sz * 1.18, sz * 1.18, eang[i], 1.0, pulse, flash, pi[0], pi[1], pi[2], 1.0);
        continue;
      }

      if (kind === ENEMY_MITE) {
        // Tiny fast splitter shard-mite (small diamond)
        this.pushInstance(
          x,
          y,
          sz * 1.25,
          sz * 1.0,
          eang[i],
          9.0,
          theme.wireframeEnemies ? -0.22 : 0.0,
          flash,
          ps[0],
          ps[1],
          ps[2],
          0.96,
        );
        continue;
      }

      const m = emix[i];
      const r = p1[0] + (p2[0] - p1[0]) * m;
      const g = p1[1] + (p2[1] - p1[1]) * m;
      const b = p1[2] + (p2[2] - p1[2]) * m;
      this.pushInstance(x, y, sz, sz, eang[i], 0.0, wireParam, flash, r, g, b, p1[3]);
    }

    // Subtle dark silhouette disc under the player ship so it stays razor-readable over bright shockwaves
    this.pushInstance(
      sim.player.x,
      sim.player.y,
      46,
      46,
      0,
      6.0,
      0,
      0,
      theme.bgOuter[0],
      theme.bgOuter[1],
      theme.bgOuter[2],
      0.82,
    );

    this.flushInstances(camX, camY, invHalfW, invHalfH, false);

    // Pass 3: Additive Neon Glow Layer (Pickups, Trails, Bullets, Blades, Shockwaves, Particles, Player)
    const pk = sim.pickups;
    const pkCol = theme.pickupColor;
    for (let i = 0; i < pk.count; i++) {
      const x = pk.x[i];
      const y = pk.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const isHeal = pk.kind[i] === 2;
      const sz = isHeal ? 16 : pk.kind[i] === 1 ? 11.5 : 8.0;
      const r = isHeal ? 0.35 : pkCol[0];
      const g = isHeal ? 1.0 : pkCol[1];
      const b = isHeal ? 0.65 : pkCol[2];
      this.pushInstance(x, y, sz, sz, sim.simTime * 2.5 + i, 5.0, 0, 0, r, g, b, 0.92);
    }

    // Player Trails
    const tr = sim.trails;
    const pg = theme.playerGlow;
    for (let i = 0; i < tr.count; i++) {
      const alpha = (tr.life[i] / tr.maxLife[i]) * (tr.isDash[i] ? 0.72 : 0.35);
      const sz = tr.size[i] * (0.65 + 0.35 * (tr.life[i] / tr.maxLife[i]));
      this.pushInstance(tr.x[i], tr.y[i], sz * 1.9, sz * 1.5, tr.angle[i], 4.0, 0, 0, pg[0], pg[1], pg[2], alpha);
    }

    // Shockwaves
    const sw = sim.shockwaves;
    for (let i = 0; i < sw.count; i++) {
      const x = sw.x[i];
      const y = sw.y[i];
      const rad = sw.radius[i];
      if (x + rad < minX || x - rad > maxX || y + rad < minY || y - rad > maxY) continue;
      const alpha = (sw.life[i] / sw.maxLife[i]) * sw.a[i];
      const thickNorm = Math.min(0.42, Math.max(0.04, sw.thickness[i] / Math.max(rad, 12)));
      this.pushInstance(x, y, rad * 2, rad * 2, 0, 3.0, thickNorm, 0, sw.r[i], sw.g[i], sw.b[i], alpha);
    }

    // Bullets (Bold Luminous Plasma Bolts & Piercing Beams)
    const bl = sim.bullets;
    const b1 = theme.bulletPrimary;
    const b2 = theme.bulletPierce;
    for (let i = 0; i < bl.count; i++) {
      const x = bl.x[i];
      const y = bl.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const col = bl.kind[i] === BULLET_PIERCE ? b2 : b1;
      const fade = Math.min(1, bl.life[i] * 4);
      this.pushInstance(
        x,
        y,
        bl.length[i],
        bl.width[i] * 2.25,
        bl.angle[i],
        2.0,
        0,
        0,
        col[0],
        col[1],
        col[2],
        fade,
      );
    }

    // Orbiting Spinning Blades + Faint Orbit Guide Ring
    const blades = sim.getActiveBladePositions();
    const blCol = theme.bladeColor;
    if (blades.count > 0) {
      this.pushInstance(
        sim.player.x,
        sim.player.y,
        blades.radius * 2,
        blades.radius * 2,
        0,
        3.0,
        0.03,
        0,
        blCol[0],
        blCol[1],
        blCol[2],
        0.16,
      );
      for (let i = 0; i < blades.count; i++) {
        const a = sim.player.bladeAngle + (i / blades.count) * Math.PI * 2 + Math.PI * 0.5;
        this.pushInstance(
          blades.x[i],
          blades.y[i],
          28,
          14,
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
          36,
          36,
          0,
          6.0,
          0,
          0,
          blCol[0],
          blCol[1],
          blCol[2],
          0.32,
        );
      }
    }

    // Particles
    const pt = sim.particles;
    for (let i = 0; i < pt.count; i++) {
      const x = pt.x[i];
      const y = pt.y[i];
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const t = pt.life[i] / pt.maxLife[i];
      const shape = pt.shape[i];
      const sz = pt.size[i] * (0.45 + 0.55 * t);
      if (shape === PARTICLE_SPARK) {
        this.pushInstance(
          x,
          y,
          sz * 3.1,
          sz * 0.85,
          pt.angle[i],
          2.0,
          0,
          0,
          pt.r[i],
          pt.g[i],
          pt.b[i],
          t * pt.a[i],
        );
      } else if (shape === PARTICLE_GLOW) {
        this.pushInstance(x, y, sz * 2.4, sz * 2.4, 0, 6.0, 0, 0, pt.r[i], pt.g[i], pt.b[i], t * pt.a[i]);
      } else {
        this.pushInstance(
          x,
          y,
          sz,
          sz,
          pt.angle[i],
          0.0,
          0,
          0,
          pt.r[i],
          pt.g[i],
          pt.b[i],
          t * pt.a[i],
        );
      }
    }

    // Player Arrow Ship + Halo Aura
    const p = sim.player;
    const pc = theme.playerColor;
    const odGlow = sim.overdriveActive ? theme.overdriveAura : pg;
    const auraSize = sim.overdriveActive ? 74 + Math.sin(sim.simTime * 12) * 10 : 54;
    this.pushInstance(p.x, p.y, auraSize, auraSize, 0, 6.0, 0, 0, odGlow[0], odGlow[1], odGlow[2], 0.44);
    if (p.invulnTimer > 0) {
      this.pushInstance(p.x, p.y, 44, 44, 0, 3.0, 0.11, 0, pc[0], pc[1], pc[2], 0.55);
    }
    this.pushInstance(p.x, p.y, 32, 24, p.angle, 4.0, 0, p.hitFlash, pc[0], pc[1], pc[2], 1.0);

    // Faint directional aim guide ticks + crisp neon reticle when playing
    if (sim.mode === 'playing') {
      const aimCos = Math.cos(p.angle);
      const aimSin = Math.sin(p.angle);
      for (let t = 1; t <= 4; t++) {
        const dist = 34 + t * 34;
        const tickAlpha = input.useMouseAim ? 0.34 - t * 0.055 : 0.22 - t * 0.038;
        this.pushInstance(
          p.x + aimCos * dist,
          p.y + aimSin * dist,
          14 - t * 1.4,
          4.2,
          p.angle,
          2.0,
          0,
          0,
          pg[0],
          pg[1],
          pg[2],
          tickAlpha,
        );
      }

      if (input.useMouseAim) {
        const rx = input.mouseWorldX;
        const ry = input.mouseWorldY;
        this.pushInstance(rx, ry, 30, 30, 0, 3.0, 0.11, 0, pg[0], pg[1], pg[2], 0.78);
        this.pushInstance(rx, ry, 14, 14, sim.simTime * 1.8, 9.0, -0.24, 0, pc[0], pc[1], pc[2], 0.86);
        this.pushInstance(rx, ry, 5.5, 5.5, 0, 6.0, 0, 0, pc[0], pc[1], pc[2], 0.95);
      }
    }

    // Off-screen Tide Core directional indicator chevron
    if (sim.activeCoreIndex >= 0 && sim.activeCoreIndex < eCount) {
      const cx = ex[sim.activeCoreIndex];
      const cy = ey[sim.activeCoreIndex];
      if (cx < camX - halfW + 24 || cx > camX + halfW - 24 || cy < camY - halfH + 24 || cy > camY + halfH - 24) {
        const ang = Math.atan2(cy - camY, cx - camX);
        const padX = halfW - 46;
        const padY = halfH - 46;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const tx = Math.abs(cosA) > 0.001 ? padX / Math.abs(cosA) : 1e6;
        const ty = Math.abs(sinA) > 0.001 ? padY / Math.abs(sinA) : 1e6;
        const tEdge = Math.min(tx, ty);
        const ix = camX + cosA * tEdge;
        const iy = camY + sinA * tEdge;
        this.pushInstance(ix, iy, 28, 22, ang, 4.0, 0, 0.4, co[0], co[1], co[2], 0.92);
        this.pushInstance(ix, iy, 40, 40, 0, 3.0, 0.1, 0, ci[0], ci[1], ci[2], 0.65);
      }
    }

    this.flushInstances(camX, camY, invHalfW, invHalfH, true);
  }

  dispose(): void {
    const gl = this.gl;
    gl.deleteBuffer(this.quadVbo);
    gl.deleteBuffer(this.instVbo);
    gl.deleteVertexArray(this.instVao);
    gl.deleteVertexArray(this.bgVao);
    gl.deleteProgram(this.instProgram);
    gl.deleteProgram(this.bgProgram);
  }
}
