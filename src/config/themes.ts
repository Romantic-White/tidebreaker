export type RGBA = readonly [number, number, number, number];

export interface ThemePalette {
  readonly id: 'bloom' | 'corona' | 'umbra' | 'fibre';
  readonly index: number;
  readonly code: string;
  readonly enName: string;
  readonly zhName: string;
  readonly tagline: string;
  readonly styleMode: number; // 0=bloom, 1=corona, 2=umbra, 3=fibre
  readonly wireframeEnemies: boolean;

  // WebGL RGBA colors (0..1)
  readonly bgInner: RGBA;
  readonly bgOuter: RGBA;
  readonly gridColor: RGBA;
  readonly boundaryColor: RGBA;
  readonly enemyPrimary: RGBA;
  readonly enemySecondary: RGBA;
  readonly enemyHeavy: RGBA;
  readonly enemySplitter: RGBA;
  readonly enemyPulse: RGBA;
  readonly enemyInfected: RGBA;
  readonly coreOuter: RGBA;
  readonly coreInner: RGBA;
  readonly bulletPrimary: RGBA;
  readonly bulletPierce: RGBA;
  readonly bladeColor: RGBA;
  readonly playerColor: RGBA;
  readonly playerHull: RGBA;
  readonly playerTrim: RGBA;
  readonly playerCore: RGBA;
  readonly playerGlow: RGBA;
  readonly pickupColor: RGBA;
  readonly shockwaveColor: RGBA;
  readonly overdriveAura: RGBA;

  // CSS tokens for DOM HUD
  readonly css: {
    readonly bg: string;
    readonly panel: string;
    readonly border: string;
    readonly text: string;
    readonly muted: string;
    readonly accent: string;
    readonly accentSoft: string;
    readonly accent2: string;
    readonly danger: string;
    readonly contag: string;
    readonly glow: string;
  };
}

export const THEMES: readonly ThemePalette[] = [
  {
    id: 'bloom',
    index: 0,
    code: '01',
    enName: 'BLOOM',
    zhName: '点阵',
    tagline: '深绯夜幕 · 玫粉潮涌 · 脉冲边界',
    styleMode: 0,
    wireframeEnemies: false,
    bgInner: [0.09, 0.02, 0.06, 1.0],
    bgOuter: [0.025, 0.006, 0.018, 1.0],
    gridColor: [0.95, 0.22, 0.56, 0.16],
    boundaryColor: [1.0, 0.2, 0.58, 0.9],
    enemyPrimary: [1.0, 0.24, 0.55, 0.94],
    enemySecondary: [1.0, 0.54, 0.68, 0.95],
    enemyHeavy: [0.88, 0.14, 0.36, 0.98],
    enemySplitter: [1.0, 0.76, 0.32, 0.97],
    enemyPulse: [0.76, 0.38, 1.0, 0.97],
    enemyInfected: [1.0, 0.08, 0.92, 1.0],
    coreOuter: [1.0, 0.3, 0.65, 1.0],
    coreInner: [1.0, 0.9, 0.96, 1.0],
    bulletPrimary: [1.0, 0.88, 0.42, 1.0],
    bulletPierce: [1.0, 0.62, 0.92, 1.0],
    bladeColor: [1.0, 0.72, 0.88, 1.0],
    playerColor: [1.0, 0.96, 0.98, 1.0],
    playerHull: [0.07, 0.04, 0.1, 1.0],
    playerTrim: [1.0, 0.86, 0.36, 1.0],
    playerCore: [0.28, 0.96, 1.0, 1.0],
    playerGlow: [1.0, 0.28, 0.64, 0.85],
    pickupColor: [1.0, 0.82, 0.45, 0.95],
    shockwaveColor: [1.0, 0.32, 0.75, 0.95],
    overdriveAura: [1.0, 0.14, 0.55, 1.0],
    css: {
      bg: '#0b0308',
      panel: 'rgba(24, 7, 18, 0.76)',
      border: 'rgba(255, 86, 158, 0.34)',
      text: '#fff0f6',
      muted: '#cfa0b8',
      accent: '#ff4791',
      accentSoft: 'rgba(255, 71, 145, 0.18)',
      accent2: '#ffd166',
      danger: '#ff3366',
      contag: '#ff3df0',
      glow: 'rgba(255, 62, 138, 0.42)',
    },
  },
  {
    id: 'corona',
    index: 1,
    code: '02',
    enName: 'CORONA',
    zhName: '星冕',
    tagline: '紫靛深空 · 珊瑚橘潮 · 青白贯穿光束',
    styleMode: 1,
    wireframeEnemies: false,
    bgInner: [0.06, 0.035, 0.14, 1.0],
    bgOuter: [0.018, 0.01, 0.05, 1.0],
    gridColor: [0.46, 0.34, 0.95, 0.18],
    boundaryColor: [1.0, 0.48, 0.26, 0.92],
    enemyPrimary: [1.0, 0.42, 0.22, 0.94],
    enemySecondary: [1.0, 0.7, 0.28, 0.95],
    enemyHeavy: [0.94, 0.22, 0.26, 0.98],
    enemySplitter: [0.42, 0.92, 1.0, 0.97],
    enemyPulse: [0.78, 0.46, 1.0, 0.97],
    enemyInfected: [1.0, 0.22, 0.78, 1.0],
    coreOuter: [1.0, 0.56, 0.24, 1.0],
    coreInner: [0.75, 0.98, 1.0, 1.0],
    bulletPrimary: [0.58, 0.96, 1.0, 1.0],
    bulletPierce: [0.85, 1.0, 1.0, 1.0],
    bladeColor: [0.48, 0.94, 1.0, 1.0],
    playerColor: [0.92, 0.99, 1.0, 1.0],
    playerHull: [0.05, 0.05, 0.12, 1.0],
    playerTrim: [0.38, 0.96, 1.0, 1.0],
    playerCore: [1.0, 0.78, 0.24, 1.0],
    playerGlow: [0.42, 0.92, 1.0, 0.88],
    pickupColor: [0.64, 0.98, 0.92, 0.95],
    shockwaveColor: [0.52, 0.95, 1.0, 0.95],
    overdriveAura: [1.0, 0.52, 0.2, 1.0],
    css: {
      bg: '#070414',
      panel: 'rgba(17, 11, 36, 0.78)',
      border: 'rgba(130, 238, 255, 0.32)',
      text: '#f3f7ff',
      muted: '#b5b0d8',
      accent: '#63f0ff',
      accentSoft: 'rgba(99, 240, 255, 0.16)',
      accent2: '#ff7847',
      danger: '#ff4c4c',
      contag: '#ff48b0',
      glow: 'rgba(99, 240, 255, 0.42)',
    },
  },
  {
    id: 'umbra',
    index: 2,
    code: '03',
    enName: 'UMBRA',
    zhName: '日蚀',
    tagline: '黑曜星环 · 白金空心线框 · 琥珀流光',
    styleMode: 2,
    wireframeEnemies: true,
    bgInner: [0.045, 0.04, 0.032, 1.0],
    bgOuter: [0.012, 0.012, 0.014, 1.0],
    gridColor: [0.95, 0.74, 0.28, 0.2],
    boundaryColor: [0.98, 0.76, 0.3, 0.92],
    enemyPrimary: [0.96, 0.94, 0.88, 0.95],
    enemySecondary: [0.98, 0.82, 0.38, 0.96],
    enemyHeavy: [1.0, 0.64, 0.22, 0.98],
    enemySplitter: [1.0, 0.94, 0.62, 0.98],
    enemyPulse: [0.98, 0.54, 0.28, 0.98],
    enemyInfected: [1.0, 0.46, 0.18, 1.0],
    coreOuter: [1.0, 0.78, 0.3, 1.0],
    coreInner: [1.0, 0.98, 0.92, 1.0],
    bulletPrimary: [1.0, 0.86, 0.44, 1.0],
    bulletPierce: [1.0, 0.98, 0.88, 1.0],
    bladeColor: [1.0, 0.82, 0.38, 1.0],
    playerColor: [1.0, 0.98, 0.92, 1.0],
    playerHull: [0.035, 0.035, 0.045, 1.0],
    playerTrim: [1.0, 0.96, 0.86, 1.0],
    playerCore: [1.0, 0.68, 0.16, 1.0],
    playerGlow: [1.0, 0.76, 0.28, 0.85],
    pickupColor: [1.0, 0.84, 0.38, 0.95],
    shockwaveColor: [1.0, 0.82, 0.36, 0.95],
    overdriveAura: [1.0, 0.72, 0.22, 1.0],
    css: {
      bg: '#050506',
      panel: 'rgba(14, 13, 12, 0.82)',
      border: 'rgba(245, 192, 86, 0.36)',
      text: '#fcf8ef',
      muted: '#c2b69d',
      accent: '#f5be4f',
      accentSoft: 'rgba(245, 190, 79, 0.16)',
      accent2: '#ffffff',
      danger: '#ff6438',
      contag: '#ff8a3d',
      glow: 'rgba(245, 190, 79, 0.4)',
    },
  },
  {
    id: 'fibre',
    index: 3,
    code: '04',
    enName: 'FIBRE',
    zhName: '弦面',
    tagline: '深青藏蓝 · 碧青方阵 · 荧光黄绿针雨与粉红传染',
    styleMode: 3,
    wireframeEnemies: false,
    bgInner: [0.015, 0.075, 0.1, 1.0],
    bgOuter: [0.006, 0.024, 0.04, 1.0],
    gridColor: [0.1, 0.84, 0.78, 0.16],
    boundaryColor: [0.14, 0.92, 0.84, 0.9],
    enemyPrimary: [0.09, 0.88, 0.8, 0.94],
    enemySecondary: [0.3, 0.98, 0.74, 0.96],
    enemyHeavy: [0.14, 0.58, 0.96, 0.98],
    enemySplitter: [0.74, 1.0, 0.36, 0.97],
    enemyPulse: [0.56, 0.52, 1.0, 0.97],
    enemyInfected: [1.0, 0.2, 0.62, 1.0],
    coreOuter: [0.22, 0.98, 0.9, 1.0],
    coreInner: [0.88, 1.0, 0.38, 1.0],
    bulletPrimary: [0.84, 1.0, 0.26, 1.0],
    bulletPierce: [0.94, 1.0, 0.56, 1.0],
    bladeColor: [0.78, 1.0, 0.36, 1.0],
    playerColor: [0.94, 1.0, 0.96, 1.0],
    playerHull: [0.03, 0.07, 0.12, 1.0],
    playerTrim: [0.86, 1.0, 0.28, 1.0],
    playerCore: [1.0, 0.26, 0.68, 1.0],
    playerGlow: [0.84, 1.0, 0.28, 0.88],
    pickupColor: [0.84, 1.0, 0.34, 0.95],
    shockwaveColor: [1.0, 0.24, 0.64, 0.95],
    overdriveAura: [1.0, 0.24, 0.62, 1.0],
    css: {
      bg: '#030d12',
      panel: 'rgba(6, 22, 30, 0.78)',
      border: 'rgba(38, 228, 208, 0.32)',
      text: '#ebfffd',
      muted: '#8ec2c4',
      accent: '#20e3d0',
      accentSoft: 'rgba(32, 227, 208, 0.16)',
      accent2: '#d8ff3c',
      danger: '#ff4268',
      contag: '#ff2e93',
      glow: 'rgba(32, 227, 208, 0.42)',
    },
  },
];

export const DEFAULT_THEME_INDEX = 3; // 04 FIBRE / 弦面

export function applyThemeCss(theme: ThemePalette): void {
  const root = document.documentElement.style;
  root.setProperty('--bg', theme.css.bg);
  root.setProperty('--panel', theme.css.panel);
  root.setProperty('--border', theme.css.border);
  root.setProperty('--text', theme.css.text);
  root.setProperty('--muted', theme.css.muted);
  root.setProperty('--accent', theme.css.accent);
  root.setProperty('--accent-soft', theme.css.accentSoft);
  root.setProperty('--accent-2', theme.css.accent2);
  root.setProperty('--danger', theme.css.danger);
  root.setProperty('--contag', theme.css.contag);
  root.setProperty('--glow', theme.css.glow);
}
