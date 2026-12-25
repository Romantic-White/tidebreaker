export interface TidePhaseConfig {
  readonly index: number; // 0..4
  readonly code: string;
  readonly name: string;
  readonly label: string;
  readonly coreDelay: number; // seconds before Tide Core arrives
  readonly targetCount: number; // baseline active horde target
  readonly spawnPerSec: number;
  readonly wallInterval: number; // seconds between tidal wall surges
  readonly wallCount: number; // units per tidal wall
  readonly enemyHp: number;
  readonly enemySpeed: number;
  readonly heavyChance: number; // Hex Bastion
  readonly fastChance: number; // Dart Triangle
  readonly splitterChance: number; // Splitter Diamond
  readonly pulseChance: number; // Pulse Orb
  readonly coreHp: number;
  readonly coreSpeed: number;
}

export const TIDE_PHASES: readonly TidePhaseConfig[] = [
  {
    index: 0,
    code: '01',
    name: '初潮',
    label: '01 初潮',
    coreDelay: 42,
    targetCount: 1500,
    spawnPerSec: 165,
    wallInterval: 6.8,
    wallCount: 240,
    enemyHp: 15,
    enemySpeed: 106,
    heavyChance: 0.07,
    fastChance: 0.14,
    splitterChance: 0.07,
    pulseChance: 0.05,
    coreHp: 960,
    coreSpeed: 74,
  },
  {
    index: 1,
    code: '02',
    name: '涌潮',
    label: '02 涌潮',
    coreDelay: 46,
    targetCount: 2700,
    spawnPerSec: 225,
    wallInterval: 6.4,
    wallCount: 340,
    enemyHp: 24,
    enemySpeed: 118,
    heavyChance: 0.09,
    fastChance: 0.17,
    splitterChance: 0.09,
    pulseChance: 0.07,
    coreHp: 2050,
    coreSpeed: 82,
  },
  {
    index: 2,
    code: '03',
    name: '怒潮',
    label: '03 怒潮',
    coreDelay: 50,
    targetCount: 4800,
    spawnPerSec: 340,
    wallInterval: 5.9,
    wallCount: 500,
    enemyHp: 36,
    enemySpeed: 130,
    heavyChance: 0.11,
    fastChance: 0.2,
    splitterChance: 0.1,
    pulseChance: 0.08,
    coreHp: 3600,
    coreSpeed: 90,
  },
  {
    index: 3,
    code: '04',
    name: '渊潮',
    label: '04 渊潮',
    coreDelay: 54,
    targetCount: 8200,
    spawnPerSec: 510,
    wallInterval: 5.3,
    wallCount: 720,
    enemyHp: 50,
    enemySpeed: 142,
    heavyChance: 0.13,
    fastChance: 0.21,
    splitterChance: 0.11,
    pulseChance: 0.09,
    coreHp: 5800,
    coreSpeed: 98,
  },
  {
    index: 4,
    code: '05',
    name: '终潮',
    label: '05 终潮',
    coreDelay: 58,
    targetCount: 13000,
    spawnPerSec: 760,
    wallInterval: 4.8,
    wallCount: 1000,
    enemyHp: 68,
    enemySpeed: 154,
    heavyChance: 0.14,
    fastChance: 0.22,
    splitterChance: 0.12,
    pulseChance: 0.1,
    coreHp: 9000,
    coreSpeed: 106,
  },
];

export const TOTAL_CORES_TO_WIN = TIDE_PHASES.length;

export function getPhaseConfig(phaseIndex: number): TidePhaseConfig {
  if (phaseIndex < TIDE_PHASES.length) {
    return TIDE_PHASES[phaseIndex];
  }
  const extra = phaseIndex - (TIDE_PHASES.length - 1);
  const last = TIDE_PHASES[TIDE_PHASES.length - 1];
  return {
    index: phaseIndex,
    code: `∞${extra}`,
    name: '无尽深潜',
    label: `∞ 深潜 ${extra}`,
    coreDelay: 52,
    targetCount: Math.min(21000, last.targetCount + extra * 2400),
    spawnPerSec: Math.min(1400, last.spawnPerSec + extra * 160),
    wallInterval: Math.max(3.4, last.wallInterval - extra * 0.25),
    wallCount: Math.min(1800, last.wallCount + extra * 220),
    enemyHp: Math.round(last.enemyHp * (1 + extra * 0.34)),
    enemySpeed: Math.min(205, last.enemySpeed + extra * 8),
    heavyChance: Math.min(0.18, last.heavyChance + extra * 0.01),
    fastChance: Math.min(0.25, last.fastChance + extra * 0.01),
    splitterChance: Math.min(0.14, last.splitterChance + extra * 0.008),
    pulseChance: Math.min(0.12, last.pulseChance + extra * 0.008),
    coreHp: Math.round(last.coreHp * (1 + extra * 0.48)),
    coreSpeed: Math.min(135, last.coreSpeed + extra * 5),
  };
}
