export interface TidePhaseConfig {
  readonly index: number; // 0..4
  readonly code: string;
  readonly name: string;
  readonly label: string;
  readonly coreDelay: number; // seconds before Tide Core arrives
  readonly targetCount: number; // baseline active horde target
  readonly spawnPerSec: number;
  readonly wallInterval: number; // seconds between tidal wall surges
  readonly wallCount: number; // squares per tidal wall
  readonly enemyHp: number;
  readonly enemySpeed: number;
  readonly heavyChance: number;
  readonly fastChance: number;
  readonly coreHp: number;
  readonly coreSpeed: number;
}

export const TIDE_PHASES: readonly TidePhaseConfig[] = [
  {
    index: 0,
    code: '01',
    name: '初潮',
    label: '01 初潮',
    coreDelay: 38,
    targetCount: 1400,
    spawnPerSec: 120,
    wallInterval: 8.0,
    wallCount: 220,
    enemyHp: 14,
    enemySpeed: 108,
    heavyChance: 0.05,
    fastChance: 0.14,
    coreHp: 900,
    coreSpeed: 74,
  },
  {
    index: 1,
    code: '02',
    name: '涌潮',
    label: '02 涌潮',
    coreDelay: 44,
    targetCount: 2800,
    spawnPerSec: 210,
    wallInterval: 7.0,
    wallCount: 360,
    enemyHp: 22,
    enemySpeed: 120,
    heavyChance: 0.08,
    fastChance: 0.18,
    coreHp: 1900,
    coreSpeed: 82,
  },
  {
    index: 2,
    code: '03',
    name: '怒潮',
    label: '03 怒潮',
    coreDelay: 48,
    targetCount: 5000,
    spawnPerSec: 340,
    wallInterval: 6.2,
    wallCount: 520,
    enemyHp: 34,
    enemySpeed: 132,
    heavyChance: 0.11,
    fastChance: 0.22,
    coreHp: 3400,
    coreSpeed: 90,
  },
  {
    index: 3,
    code: '04',
    name: '渊潮',
    label: '04 渊潮',
    coreDelay: 52,
    targetCount: 8500,
    spawnPerSec: 520,
    wallInterval: 5.5,
    wallCount: 740,
    enemyHp: 48,
    enemySpeed: 144,
    heavyChance: 0.14,
    fastChance: 0.24,
    coreHp: 5600,
    coreSpeed: 98,
  },
  {
    index: 4,
    code: '05',
    name: '终潮',
    label: '05 终潮',
    coreDelay: 56,
    targetCount: 13500,
    spawnPerSec: 780,
    wallInterval: 4.8,
    wallCount: 1050,
    enemyHp: 66,
    enemySpeed: 156,
    heavyChance: 0.16,
    fastChance: 0.26,
    coreHp: 8800,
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
    coreDelay: 50,
    targetCount: Math.min(21000, last.targetCount + extra * 2500),
    spawnPerSec: Math.min(1400, last.spawnPerSec + extra * 160),
    wallInterval: Math.max(3.4, last.wallInterval - extra * 0.25),
    wallCount: Math.min(1800, last.wallCount + extra * 220),
    enemyHp: Math.round(last.enemyHp * (1 + extra * 0.34)),
    enemySpeed: Math.min(205, last.enemySpeed + extra * 8),
    heavyChance: Math.min(0.24, last.heavyChance + extra * 0.015),
    fastChance: Math.min(0.32, last.fastChance + extra * 0.012),
    coreHp: Math.round(last.coreHp * (1 + extra * 0.48)),
    coreSpeed: Math.min(135, last.coreSpeed + extra * 5),
  };
}
