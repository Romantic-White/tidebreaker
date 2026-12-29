export type RGBA = readonly [number, number, number, number];

export interface ThemeCssTokens {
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

  // Optical-instrument layered surface & currency/rarity tokens
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly surfaceSunk: string;
  readonly hairline: string;
  readonly accentBright: string;
  readonly inkOnAccent: string;
  readonly shard: string;
  readonly dust: string;
  readonly rarityCommon: string;
  readonly rarityRare: string;
  readonly rarityAbyssal: string;
  readonly rarityCurse: string;
}

export interface ThemePalette {
  readonly id: 'bloom' | 'corona' | 'umbra' | 'fibre';
  readonly index: number;
  readonly code: string;
  readonly enName: string;
  readonly zhName: string;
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

  // CSS tokens for DOM HUD & optical-instrument panels
  readonly css: ThemeCssTokens;
}

export const THEMES: readonly ThemePalette[] = [
  {
    id: 'bloom',
    index: 0,
    code: '01',
    enName: 'BLOOM',
    zhName: '点阵',
    styleMode: 0,
    wireframeEnemies: false,
    // Magenta nebula core fading to crisp obsidian-plum rim
    bgInner: [0.105, 0.022, 0.068, 1.0],
    bgOuter: [0.018, 0.004, 0.014, 1.0],
    gridColor: [0.96, 0.24, 0.58, 0.19],
    boundaryColor: [1.0, 0.22, 0.58, 0.92],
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
      bg: '#090208',
      panel: 'rgba(20, 6, 16, 0.90)',
      border: 'rgba(255, 92, 162, 0.44)',
      text: '#fff2f7',
      muted: '#c99bb3',
      accent: '#ff4791',
      accentSoft: 'rgba(255, 71, 145, 0.18)',
      accent2: '#ffd166',
      danger: '#ff3860',
      contag: '#ff45e8',
      glow: 'rgba(255, 68, 144, 0.36)',
      surface: 'rgba(18, 5, 14, 0.94)',
      surfaceElevated: 'rgba(31, 10, 24, 0.96)',
      surfaceSunk: 'rgba(9, 2, 8, 0.96)',
      hairline: 'rgba(255, 128, 184, 0.16)',
      accentBright: '#ff74ae',
      inkOnAccent: '#14030c',
      shard: '#ffd166',
      dust: '#ffb3d1',
      rarityCommon: '#e4c7d6',
      rarityRare: '#ff6fa8',
      rarityAbyssal: '#ffd166',
      rarityCurse: '#ff2b5e',
    },
  },
  {
    id: 'corona',
    index: 1,
    code: '02',
    enName: 'CORONA',
    zhName: '星冕',
    styleMode: 1,
    wireframeEnemies: false,
    // Deep solar-observatory cobalt core fading to midnight indigo rim
    bgInner: [0.042, 0.052, 0.145, 1.0],
    bgOuter: [0.01, 0.012, 0.044, 1.0],
    gridColor: [0.36, 0.54, 0.98, 0.19],
    boundaryColor: [1.0, 0.48, 0.24, 0.94],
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
      bg: '#050816',
      panel: 'rgba(11, 16, 36, 0.90)',
      border: 'rgba(104, 224, 255, 0.42)',
      text: '#f2f8ff',
      muted: '#9fb4d8',
      accent: '#5ae8ff',
      accentSoft: 'rgba(90, 232, 255, 0.16)',
      accent2: '#ff7a3d',
      danger: '#ff4b4b',
      contag: '#ff54a8',
      glow: 'rgba(90, 232, 255, 0.36)',
      surface: 'rgba(10, 15, 34, 0.94)',
      surfaceElevated: 'rgba(17, 25, 54, 0.96)',
      surfaceSunk: 'rgba(5, 8, 20, 0.96)',
      hairline: 'rgba(128, 212, 255, 0.16)',
      accentBright: '#94f3ff',
      inkOnAccent: '#04101c',
      shard: '#ffb347',
      dust: '#8ee8ff',
      rarityCommon: '#c8dcf2',
      rarityRare: '#5ae8ff',
      rarityAbyssal: '#ff8a3d',
      rarityCurse: '#ff3b5c',
    },
  },
  {
    id: 'umbra',
    index: 2,
    code: '03',
    enName: 'UMBRA',
    zhName: '日蚀',
    styleMode: 2,
    wireframeEnemies: true,
    // Smoked-bronze obsidian core fading to pitch eclipse black; strictly gold/ivory/copper
    bgInner: [0.056, 0.046, 0.03, 1.0],
    bgOuter: [0.008, 0.008, 0.009, 1.0],
    gridColor: [0.95, 0.74, 0.28, 0.22],
    boundaryColor: [0.98, 0.76, 0.3, 0.94],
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
      bg: '#050505',
      panel: 'rgba(14, 13, 11, 0.92)',
      border: 'rgba(245, 192, 86, 0.46)',
      text: '#fcf8ee',
      muted: '#bfb299',
      accent: '#f2b949',
      accentSoft: 'rgba(242, 185, 73, 0.16)',
      accent2: '#fff8e7',
      danger: '#e85a30',
      contag: '#ff8c38',
      glow: 'rgba(242, 185, 73, 0.34)',
      surface: 'rgba(15, 14, 12, 0.95)',
      surfaceElevated: 'rgba(25, 22, 18, 0.97)',
      surfaceSunk: 'rgba(7, 7, 6, 0.97)',
      hairline: 'rgba(245, 198, 102, 0.16)',
      accentBright: '#ffd97d',
      inkOnAccent: '#0c0904',
      shard: '#f5c451',
      dust: '#e6d7b8',
      rarityCommon: '#cfc5b2',
      rarityRare: '#fff3d6',
      rarityAbyssal: '#f5b83d',
      rarityCurse: '#d9532b',
    },
  },
  {
    id: 'fibre',
    index: 3,
    code: '04',
    enName: 'FIBRE',
    zhName: '弦面',
    styleMode: 3,
    wireframeEnemies: false,
    // Deep bathysphere emerald-teal core fading to abyssal marine obsidian
    bgInner: [0.014, 0.088, 0.108, 1.0],
    bgOuter: [0.004, 0.018, 0.03, 1.0],
    gridColor: [0.12, 0.86, 0.78, 0.19],
    boundaryColor: [0.14, 0.94, 0.84, 0.92],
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
      bg: '#030b10',
      panel: 'rgba(6, 20, 27, 0.90)',
      border: 'rgba(36, 226, 204, 0.44)',
      text: '#eafffc',
      muted: '#88bdbd',
      accent: '#20e3cc',
      accentSoft: 'rgba(32, 227, 204, 0.16)',
      accent2: '#d4f556',
      danger: '#ff466a',
      contag: '#ff3a8e',
      glow: 'rgba(32, 227, 204, 0.36)',
      surface: 'rgba(6, 20, 26, 0.94)',
      surfaceElevated: 'rgba(11, 32, 40, 0.96)',
      surfaceSunk: 'rgba(3, 11, 16, 0.96)',
      hairline: 'rgba(56, 232, 212, 0.16)',
      accentBright: '#6ef7e4',
      inkOnAccent: '#021316',
      shard: '#e5c158',
      dust: '#7df2e6',
      rarityCommon: '#b6d8d8',
      rarityRare: '#2ee8d2',
      rarityAbyssal: '#e5c158',
      rarityCurse: '#ff3d6e',
    },
  },
];

export const DEFAULT_THEME_INDEX = 3; // 04 FIBRE / 弦面

export function applyThemeCss(theme: ThemePalette): void {
  const rootEl = document.documentElement;
  rootEl.dataset.theme = theme.id;

  const root = rootEl.style;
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

  // Optical-instrument surface hierarchy & theme-unified currency/rarity tokens
  root.setProperty('--surface', theme.css.surface);
  root.setProperty('--surface-elevated', theme.css.surfaceElevated);
  root.setProperty('--surface-sunk', theme.css.surfaceSunk);
  root.setProperty('--hairline', theme.css.hairline);
  root.setProperty('--accent-bright', theme.css.accentBright);
  root.setProperty('--ink-on-accent', theme.css.inkOnAccent);
  root.setProperty('--shard', theme.css.shard);
  root.setProperty('--dust', theme.css.dust);
  root.setProperty('--rarity-common', theme.css.rarityCommon);
  root.setProperty('--rarity-rare', theme.css.rarityRare);
  root.setProperty('--rarity-abyssal', theme.css.rarityAbyssal);
  root.setProperty('--rarity-curse', theme.css.rarityCurse);
}
