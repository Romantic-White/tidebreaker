/**
 * Precision optical-instrument prism SVG icon system for 《棱镜狂潮 · Prism Surge》.
 *
 * Design rules:
 * - Uniform 24×24 coordinate grid with sharp mitered geometry (stroke-width 1.75, square caps, miter joins).
 * - Declarative primitive tables avoid raw HTML injection; DOM elements are built via createElementNS.
 * - Solid crystal core pips (`fill`) and subtle translucent prism planes (`muted`) provide faceted depth
 *   without soft blurs or gradients.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

type PrimitiveTone = 'fill' | 'thin' | 'muted';

type SvgPrimitive =
  | readonly ['polygon', string, PrimitiveTone?]
  | readonly ['polyline', string, ('thin' | 'muted')?]
  | readonly ['line', number, number, number, number, ('thin' | 'muted')?]
  | readonly ['rect', number, number, number, number, PrimitiveTone?];

const ICON_SPECS = {
  // ==================== Resources & Core Stats (9) ====================
  shard: [
    ['polygon', '12,2 19,10 12,22 5,10'],
    ['polygon', '12,2 19,10 12,12 5,10', 'muted'],
    ['polyline', '5,10 12,12 19,10', 'thin'],
    ['line', 12, 2, 12, 22, 'thin'],
    ['polygon', '12,8.5 14.2,11 12,14.5 9.8,11', 'fill'],
  ],
  dust: [
    ['polygon', '11,3 12.8,9.2 19,11 12.8,12.8 11,19 9.2,12.8 3,11 9.2,9.2'],
    ['polygon', '11,9.5 12.5,11 11,12.5 9.5,11', 'fill'],
    ['polygon', '18.5,3 20.5,5 18.5,7 16.5,5', 'fill'],
    ['polygon', '19,16.5 21,18.5 19,20.5 17,18.5', 'fill'],
    ['rect', 3.5, 4, 1.8, 1.8, 'fill'],
  ],
  hp: [
    ['polygon', '12,2.5 20.5,7 20.5,15.5 12,21.5 3.5,15.5 3.5,7'],
    ['polygon', '12,4.8 18.2,8.2 18.2,14.6 12,19 5.8,14.6 5.8,8.2', 'muted'],
    [
      'polygon',
      '10.5,7.5 13.5,7.5 13.5,10.5 16.5,10.5 16.5,13.5 13.5,13.5 13.5,16.5 10.5,16.5 10.5,13.5 7.5,13.5 7.5,10.5 10.5,10.5',
      'fill',
    ],
  ],
  shield: [
    ['polygon', '12,2.5 20,6 18.5,15 12,21.5 5.5,15 4,6'],
    ['polygon', '12,2.5 20,6 18.5,15 12,21.5', 'muted'],
    ['polyline', '7.5,9.5 12,13 16.5,9.5', 'thin'],
    ['polygon', '12,6.5 14,9 12,11.5 10,9', 'fill'],
  ],
  dash: [
    ['polyline', '13,4.5 20.5,12 13,19.5'],
    ['polyline', '7.5,6.5 13,12 7.5,17.5'],
    ['line', 3, 9, 7.5, 9, 'thin'],
    ['line', 2.5, 12, 9.5, 12],
    ['line', 3, 15, 7.5, 15, 'thin'],
    ['polygon', '15.5,12 18,10.2 19.5,12 18,13.8', 'fill'],
  ],
  overdrive: [
    ['polygon', '12,3.5 20.5,12 12,20.5 3.5,12'],
    ['rect', 8, 8, 8, 8, 'thin'],
    ['line', 12, 1.5, 12, 5.5],
    ['line', 12, 18.5, 12, 22.5],
    ['line', 1.5, 12, 5.5, 12],
    ['line', 18.5, 12, 22.5, 12],
    ['polygon', '12,9 15,12 12,15 9,12', 'fill'],
  ],
  crit: [
    ['polyline', '4,8.5 4,4 8.5,4'],
    ['polyline', '15.5,4 20,4 20,8.5'],
    ['polyline', '20,15.5 20,20 15.5,20'],
    ['polyline', '8.5,20 4,20 4,15.5'],
    ['line', 12, 2, 12, 7, 'thin'],
    ['line', 12, 17, 12, 22, 'thin'],
    ['line', 2, 12, 7, 12, 'thin'],
    ['line', 17, 12, 22, 12, 'thin'],
    ['polygon', '12,9.2 14.8,12 12,14.8 9.2,12', 'fill'],
  ],
  firepower: [
    ['polyline', '7,18 7,8.5 9.5,6'],
    ['polyline', '17,18 17,8.5 14.5,6'],
    ['polygon', '5,18 19,18 17.5,21 6.5,21'],
    ['line', 12, 18, 12, 8.5, 'thin'],
    ['line', 4.5, 14, 7, 14, 'thin'],
    ['line', 17, 14, 19.5, 14, 'thin'],
    ['polygon', '12,2 14.8,5.5 12,9 9.2,5.5', 'fill'],
  ],
  speed: [
    ['polygon', '12,2.5 20,16 15,14 12,17 9,14 4,16'],
    ['polygon', '12,2.5 20,16 15,14 12,11', 'muted'],
    ['polygon', '12,17.5 14.2,19.8 12,22.2 9.8,19.8', 'fill'],
    ['line', 4.5, 19, 7, 17, 'thin'],
    ['line', 19.5, 19, 17, 17, 'thin'],
  ],

  // ==================== 7 Archetypes (7) ====================
  arch_lightning: [
    ['polygon', '14,2.5 6.5,12.5 11.8,12.5 9.5,21.5 17.5,11 12.2,11'],
    ['polygon', '14,2.5 6.5,12.5 11.8,12.5 12.2,11', 'muted'],
    ['polygon', '18.5,5 20,6.5 18.5,8 17,6.5', 'fill'],
    ['polygon', '5.5,16 7,17.5 5.5,19 4,17.5', 'fill'],
  ],
  arch_frost: [
    ['line', 12, 2.5, 12, 21.5],
    ['line', 3.8, 7.25, 20.2, 16.75],
    ['line', 20.2, 7.25, 3.8, 16.75],
    ['polygon', '12,7.5 15.9,9.75 15.9,14.25 12,16.5 8.1,14.25 8.1,9.75', 'thin'],
    ['polyline', '9.5,5 12,7 14.5,5', 'thin'],
    ['polyline', '9.5,19 12,17 14.5,19', 'thin'],
    ['polygon', '12,10 13.8,12 12,14 10.2,12', 'fill'],
  ],
  arch_beam: [
    ['polygon', '11,5.5 16,17.5 6,17.5'],
    ['polygon', '11,5.5 16,17.5 11,14.5', 'muted'],
    ['line', 2, 13, 8, 13],
    ['line', 13.5, 11, 21.5, 7],
    ['line', 14.2, 12.5, 22, 12.5],
    ['line', 15, 14, 21.5, 18, 'thin'],
    ['polygon', '11,11 12.6,12.6 11,14.2 9.4,12.6', 'fill'],
  ],
  arch_blast: [
    [
      'polygon',
      '12,3.2 14.3,8.3 19.2,4.8 15.7,10.2 20.8,12 15.7,13.8 19.2,19.2 14.3,15.7 12,20.8 9.7,15.7 4.8,19.2 8.3,13.8 3.2,12 8.3,10.2 4.8,4.8 9.7,8.3',
    ],
    ['polygon', '12,9.2 14.8,12 12,14.8 9.2,12', 'fill'],
  ],
  arch_blade: [
    ['line', 4.5, 19.5, 19.5, 4.5],
    ['polyline', '15.5,4.5 19.5,4.5 19.5,8.5'],
    ['line', 6, 14.5, 9.5, 18, 'thin'],
    ['line', 19.5, 19.5, 4.5, 4.5],
    ['polyline', '8.5,4.5 4.5,4.5 4.5,8.5'],
    ['line', 18, 14.5, 14.5, 18, 'thin'],
    ['polygon', '12,9.5 14.5,12 12,14.5 9.5,12', 'fill'],
  ],
  arch_barrage: [
    ['polygon', '12,2.5 14.2,9 12,7.5 9.8,9', 'fill'],
    ['polygon', '5.5,6.5 9,12 6.8,11.5 5,13', 'fill'],
    ['polygon', '18.5,6.5 19,13 17.2,11.5 15,12', 'fill'],
    ['line', 12, 8, 12, 20.5],
    ['line', 7.2, 11.5, 10.5, 20, 'thin'],
    ['line', 16.8, 11.5, 13.5, 20, 'thin'],
    ['line', 3.5, 14, 8, 21, 'thin'],
    ['line', 20.5, 14, 16, 21, 'thin'],
    ['polyline', '7,21 12,19 17,21'],
  ],
  arch_survival: [
    ['polygon', '12,2.5 20.5,6.5 20.5,15.5 12,21.5 3.5,15.5 3.5,6.5'],
    ['polygon', '12,5.5 17.5,8.3 17.5,14.5 12,18.5 6.5,14.5 6.5,8.3', 'thin'],
    ['line', 3.5, 11, 6.5, 11, 'thin'],
    ['line', 17.5, 11, 20.5, 11, 'thin'],
    ['polygon', '12,9 15,12 12,15 9,12', 'fill'],
  ],

  // ==================== Build & Special Mechanics (8) ====================
  fusion: [
    ['polygon', '9,5 15.5,12 9,19 2.5,12'],
    ['polygon', '15,5 21.5,12 15,19 8.5,12'],
    ['polygon', '12,8.2 15.5,12 12,15.8 8.5,12', 'muted'],
    ['polygon', '12,9.8 14.2,12 12,14.2 9.8,12', 'fill'],
  ],
  overclock: [
    ['polygon', '12,3 20.5,12 12,21 3.5,12', 'thin'],
    ['polyline', '7,14.5 12,9.5 17,14.5'],
    ['polyline', '8,10.5 12,6.5 16,10.5'],
    ['line', 12, 1.5, 12, 3.5],
    ['line', 12, 14, 12, 18.5],
    ['polygon', '12,14 14,16 12,18 10,16', 'fill'],
  ],
  relic: [
    ['polyline', '4.5,8.5 8,4 16,4 19.5,8.5', 'thin'],
    ['polyline', '4.5,15.5 8,20 16,20 19.5,15.5', 'thin'],
    ['line', 2.5, 12, 5.5, 12],
    ['line', 18.5, 12, 21.5, 12],
    ['polygon', '12,6.5 16.5,12 12,17.5 7.5,12'],
    ['polygon', '12,6.5 16.5,12 12,12', 'muted'],
    ['polygon', '12,10.2 13.8,12 12,13.8 10.2,12', 'fill'],
  ],
  curse: [
    ['polyline', '8.5,6.5 4,6.5 12,20.5 20,6.5 15.5,6.5'],
    ['line', 12, 2.5, 12, 21.5],
    ['line', 7, 10.5, 17, 10.5, 'thin'],
    ['line', 7, 3.5, 9.5, 6.5, 'thin'],
    ['line', 17, 3.5, 14.5, 6.5, 'thin'],
    ['polygon', '12,8.5 14,10.5 12,12.5 10,10.5', 'fill'],
  ],
  synergy: [
    ['polygon', '12,5.5 18.5,17 5.5,17', 'thin'],
    ['polygon', '12,2.5 14.5,5.5 12,8.5 9.5,5.5', 'fill'],
    ['polygon', '5.5,14 8,17 5.5,20 3,17', 'fill'],
    ['polygon', '18.5,14 21,17 18.5,20 16,17', 'fill'],
    ['polygon', '12,10.8 14.2,13 12,15.2 9.8,13'],
  ],
  beacon: [
    ['polygon', '12,9.5 15,21 9,21'],
    ['line', 6.5, 21, 17.5, 21],
    ['polygon', '12,4 14.5,6.5 12,9 9.5,6.5', 'fill'],
    ['polyline', '7.5,3.5 5,6.5 7.5,9.5', 'thin'],
    ['polyline', '5,2 2.5,6.5 5,11', 'thin'],
    ['polyline', '16.5,3.5 19,6.5 16.5,9.5', 'thin'],
    ['polyline', '19,2 21.5,6.5 19,11', 'thin'],
  ],
  rift: [
    ['polyline', '18,2.5 11.5,7.5 13,10.5 7,15.5 6,21.5'],
    ['polyline', '18,2.5 17,8.5 11,13.5 12.5,16.5 6,21.5'],
    ['polygon', '18,2.5 17,8.5 11,13.5 12.5,16.5 6,21.5 7,15.5 13,10.5 11.5,7.5', 'muted'],
    ['line', 3, 7, 7.5, 7, 'thin'],
    ['line', 16.5, 17, 21, 17, 'thin'],
    ['polygon', '12,10.5 13.6,12 12,13.5 10.4,12', 'fill'],
  ],
  forge: [
    ['polygon', '3.5,13 20.5,13 18,18.5 6,18.5'],
    ['polyline', '7.5,18.5 6,21.5 18,21.5 16.5,18.5'],
    ['polygon', '12,2.5 16.5,7.5 12,10.5 7.5,7.5'],
    ['polygon', '12,13.8 14.2,15.8 12,17.8 9.8,15.8', 'fill'],
    ['rect', 4.5, 8, 1.8, 1.8, 'fill'],
    ['rect', 17.7, 8, 1.8, 1.8, 'fill'],
  ],

  // ==================== Game Modes (4) ====================
  mode_campaign: [
    ['polygon', '12,2.5 21,12 12,21.5 3,12', 'thin'],
    ['polygon', '12,5.5 17.5,16.5 12,13.8 6.5,16.5'],
    ['polygon', '12,5.5 17.5,16.5 12,13.8', 'muted'],
    ['polygon', '12,10 13.6,11.6 12,13.2 10.4,11.6', 'fill'],
  ],
  mode_endless: [
    ['polygon', '3,12 7.5,7 12,12 7.5,17'],
    ['polygon', '12,12 16.5,7 21,12 16.5,17'],
    ['polygon', '7.5,10.5 9,12 7.5,13.5 6,12', 'fill'],
    ['polygon', '16.5,10.5 18,12 16.5,13.5 15,12', 'fill'],
  ],
  mode_bossRush: [
    ['polygon', '3.5,17.5 4.5,7.5 9,11.5 12,4.5 15,11.5 19.5,7.5 20.5,17.5'],
    ['line', 4, 20.5, 20, 20.5],
    ['polygon', '12,4.5 15,11.5 12,17.5 9,11.5', 'muted'],
    ['polygon', '12,12.5 13.8,14.5 12,16.5 10.2,14.5', 'fill'],
  ],
  mode_daily: [
    ['polygon', '8.5,4 15.5,4 20,8.5 20,15.5 15.5,20 8.5,20 4,15.5 4,8.5'],
    ['line', 12, 1.5, 12, 4],
    ['line', 12, 20, 12, 22.5],
    ['line', 1.5, 12, 4, 12],
    ['line', 20, 12, 22.5, 12],
    ['polyline', '12,7.5 12,12 15.5,14'],
    ['polygon', '12,10.5 13.5,12 12,13.5 10.5,12', 'fill'],
  ],

  // ==================== System & Navigation (19) ====================
  play: [
    ['polygon', '6.5,4 20,12 6.5,20'],
    ['polygon', '6.5,4 20,12 6.5,12', 'muted'],
    ['polygon', '9.5,9.5 14,12 9.5,14.5', 'fill'],
  ],
  loadout: [
    ['polygon', '12,3 17.5,8.5 17.5,17.5 12,21 6.5,17.5 6.5,8.5'],
    ['line', 3, 10, 6.5, 10],
    ['line', 3, 15, 6.5, 15],
    ['line', 17.5, 10, 21, 10],
    ['line', 17.5, 15, 21, 15],
    ['line', 9.5, 16.5, 14.5, 16.5, 'thin'],
    ['polygon', '12,7.5 14.5,10.5 12,13.5 9.5,10.5', 'fill'],
  ],
  starport: [
    ['polygon', '9,4.5 15,4.5 19.5,9 19.5,15 15,19.5 9,19.5 4.5,15 4.5,9'],
    ['line', 12, 2, 12, 7],
    ['line', 12, 17, 12, 22],
    ['line', 2, 12, 7, 12],
    ['line', 17, 12, 22, 12],
    ['polygon', '12,9 15,12 12,15 9,12', 'fill'],
  ],
  codex: [
    ['polygon', '3.5,4.5 11,4.5 12,6 13,4.5 20.5,4.5 20.5,19.5 13,19.5 12,18 11,19.5 3.5,19.5'],
    ['line', 12, 6, 12, 18, 'thin'],
    ['line', 6, 9, 9.5, 9, 'thin'],
    ['line', 6, 12.5, 9.5, 12.5, 'thin'],
    ['line', 6, 16, 8.5, 16, 'thin'],
    ['line', 14.5, 15, 18, 15, 'thin'],
    ['polygon', '16.5,8.5 18.2,10.2 16.5,11.9 14.8,10.2', 'fill'],
  ],
  trophy: [
    ['polygon', '6.5,4 17.5,4 16,12.5 12,15 8,12.5'],
    ['polyline', '6.5,6 3.5,6 3.5,10 7.2,11.2', 'thin'],
    ['polyline', '17.5,6 20.5,6 20.5,10 16.8,11.2', 'thin'],
    ['line', 12, 15, 12, 19],
    ['polyline', '7.5,20.5 9,19 15,19 16.5,20.5'],
    ['polygon', '12,7 13.8,9 12,11 10.2,9', 'fill'],
  ],
  medal: [
    ['polygon', '12,3 18.5,6.8 18.5,14.2 12,18 5.5,14.2 5.5,6.8'],
    ['polygon', '12,3 18.5,6.8 18.5,14.2 12,18', 'muted'],
    ['polyline', '8.5,16 7.5,21.5 12,19.5 16.5,21.5 15.5,16'],
    ['polygon', '12,7.8 14.5,10.5 12,13.2 9.5,10.5', 'fill'],
  ],
  lore: [
    ['polygon', '5,3 15.5,3 19.5,7 19.5,21 5,21'],
    ['polyline', '15,3 15,7.5 19.5,7.5', 'thin'],
    ['line', 8, 10.5, 13, 10.5, 'thin'],
    ['line', 8, 14, 16.5, 14, 'thin'],
    ['line', 8, 17.5, 12.5, 17.5, 'thin'],
    ['polygon', '15.5,16 17,17.5 15.5,19 14,17.5', 'fill'],
  ],
  settings: [
    ['polygon', '9,4.5 15,4.5 19.5,9 19.5,15 15,19.5 9,19.5 4.5,15 4.5,9'],
    ['line', 12, 2, 12, 4.5],
    ['line', 12, 19.5, 12, 22],
    ['line', 2, 12, 4.5, 12],
    ['line', 19.5, 12, 22, 12],
    ['line', 5.2, 5.2, 6.8, 6.8, 'thin'],
    ['line', 18.8, 5.2, 17.2, 6.8, 'thin'],
    ['line', 18.8, 18.8, 17.2, 17.2, 'thin'],
    ['line', 5.2, 18.8, 6.8, 17.2, 'thin'],
    ['polygon', '12,8.5 15.5,12 12,15.5 8.5,12'],
    ['polygon', '12,10.8 13.2,12 12,13.2 10.8,12', 'fill'],
  ],
  sound_on: [
    ['polygon', '3.5,9.5 8,9.5 13,5 13,19 8,14.5 3.5,14.5'],
    ['polygon', '8,9.5 13,5 13,19 8,14.5', 'muted'],
    ['polyline', '16,9 18,12 16,15'],
    ['polyline', '18.8,6.5 21.5,12 18.8,17.5', 'thin'],
  ],
  sound_off: [
    ['polygon', '3.5,9.5 8,9.5 13,5 13,19 8,14.5 3.5,14.5'],
    ['line', 16, 9, 21, 15],
    ['line', 21, 9, 16, 15],
  ],
  aim_auto: [
    ['polyline', '4.5,9 4.5,4.5 9,4.5'],
    ['polyline', '15,4.5 19.5,4.5 19.5,9'],
    ['polyline', '19.5,15 19.5,19.5 15,19.5'],
    ['polyline', '9,19.5 4.5,19.5 4.5,15'],
    ['polygon', '12,7.5 16.5,12 12,16.5 7.5,12', 'thin'],
    ['polygon', '12,10 14,12 12,14 10,12', 'fill'],
  ],
  aim_manual: [
    ['polygon', '8.5,4.5 15.5,4.5 19.5,8.5 19.5,15.5 15.5,19.5 8.5,19.5 4.5,15.5 4.5,8.5', 'thin'],
    ['line', 12, 2, 12, 8.5],
    ['line', 12, 15.5, 12, 22],
    ['line', 2, 12, 8.5, 12],
    ['line', 15.5, 12, 22, 12],
    ['rect', 11.1, 11.1, 1.8, 1.8, 'fill'],
  ],
  fullscreen: [
    ['polyline', '4,9 4,4 9,4'],
    ['polyline', '15,4 20,4 20,9'],
    ['polyline', '20,15 20,20 15,20'],
    ['polyline', '9,20 4,20 4,15'],
    ['line', 4.5, 4.5, 8, 8, 'thin'],
    ['line', 19.5, 4.5, 16, 8, 'thin'],
    ['line', 19.5, 19.5, 16, 16, 'thin'],
    ['line', 4.5, 19.5, 8, 16, 'thin'],
  ],
  pause: [
    ['polygon', '6,4.5 10,4.5 10,19.5 6,19.5'],
    ['polygon', '14,4.5 18,4.5 18,19.5 14,19.5'],
    ['rect', 6.8, 5.5, 2.4, 13, 'muted'],
    ['rect', 14.8, 5.5, 2.4, 13, 'muted'],
  ],
  reroll: [
    ['polyline', '4.5,10 8,5 17.5,5 19.5,8.5'],
    ['polyline', '16,8.5 19.5,8.5 19.5,5'],
    ['polyline', '19.5,14 16,19 6.5,19 4.5,15.5'],
    ['polyline', '8,15.5 4.5,15.5 4.5,19'],
    ['polygon', '12,10.2 13.8,12 12,13.8 10.2,12', 'fill'],
  ],
  banish: [
    ['polygon', '8.5,3.5 15.5,3.5 20.5,8.5 20.5,15.5 15.5,20.5 8.5,20.5 3.5,15.5 3.5,8.5'],
    ['polygon', '8.5,3.5 15.5,3.5 20.5,8.5 20.5,15.5 17.8,17.8 6.2,6.2', 'muted'],
    ['line', 6.2, 6.2, 17.8, 17.8],
  ],
  lock: [
    ['polyline', '8.5,10.5 8.5,6 10.5,4 13.5,4 15.5,6 15.5,10.5'],
    ['polygon', '5,10.5 19,10.5 19,18.5 16.5,20.5 7.5,20.5 5,18.5'],
    ['polygon', '5,10.5 19,10.5 19,18.5 16.5,20.5 7.5,20.5 5,18.5', 'muted'],
    ['polygon', '12,13 13.8,15 12,17 10.2,15', 'fill'],
  ],
  close: [
    ['line', 5.5, 5.5, 18.5, 18.5],
    ['line', 18.5, 5.5, 5.5, 18.5],
    ['polygon', '12,10.4 13.6,12 12,13.6 10.4,12', 'fill'],
  ],
  warning: [
    ['polygon', '12,3 21.5,19.5 2.5,19.5'],
    ['polygon', '12,3 21.5,19.5 12,16.5', 'muted'],
    ['line', 12, 9, 12, 14],
    ['polygon', '12,15.6 13.3,16.9 12,18.2 10.7,16.9', 'fill'],
  ],
} as const satisfies Record<string, readonly SvgPrimitive[]>;

export type IconName = keyof typeof ICON_SPECS;

export const ICON_NAMES: readonly IconName[] = Object.keys(ICON_SPECS) as IconName[];

/** Maps the 7 Chinese archetype labels directly to their dedicated geometric SVG icon. */
export const ARCHETYPE_ICON_MAP = {
  雷弧: 'arch_lightning',
  极寒: 'arch_frost',
  光束: 'arch_beam',
  爆破: 'arch_blast',
  刃阵: 'arch_blade',
  弹幕: 'arch_barrage',
  生存: 'arch_survival',
} as const satisfies Record<string, IconName>;

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildClassList(base: string, className?: string): string {
  const trimmed = className?.trim();
  return trimmed ? `${base} ${trimmed}` : base;
}

function toneAttrs(tone?: PrimitiveTone): ReadonlyArray<readonly [string, string]> {
  if (tone === 'fill') {
    return [
      ['fill', 'currentColor'],
      ['stroke', 'none'],
    ];
  }
  if (tone === 'thin') {
    return [
      ['stroke-width', '1.2'],
      ['opacity', '0.72'],
    ];
  }
  if (tone === 'muted') {
    return [
      ['fill', 'currentColor'],
      ['fill-opacity', '0.16'],
      ['stroke', 'none'],
    ];
  }
  return [];
}

function primitiveToAttrs(prim: SvgPrimitive): {
  tag: string;
  attrs: ReadonlyArray<readonly [string, string]>;
} {
  switch (prim[0]) {
    case 'polygon':
      return { tag: 'polygon', attrs: [['points', prim[1]], ...toneAttrs(prim[2])] };
    case 'polyline':
      return { tag: 'polyline', attrs: [['points', prim[1]], ...toneAttrs(prim[2])] };
    case 'line':
      return {
        tag: 'line',
        attrs: [
          ['x1', String(prim[1])],
          ['y1', String(prim[2])],
          ['x2', String(prim[3])],
          ['y2', String(prim[4])],
          ...toneAttrs(prim[5]),
        ],
      };
    case 'rect':
      return {
        tag: 'rect',
        attrs: [
          ['x', String(prim[1])],
          ['y', String(prim[2])],
          ['width', String(prim[3])],
          ['height', String(prim[4])],
          ...toneAttrs(prim[5]),
        ],
      };
  }
}

function serializeElement(
  tag: string,
  attrs: ReadonlyArray<readonly [string, string]>,
): string {
  const attrStr = attrs.map(([k, v]) => `${k}="${escapeAttr(v)}"`).join(' ');
  return `<${tag} ${attrStr}/>`;
}

function createSvgElement(
  tag: string,
  attrs: ReadonlyArray<readonly [string, string]>,
): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of attrs) {
    el.setAttribute(k, v);
  }
  return el;
}

/**
 * Returns a sanitized inline `<svg>` markup string for the requested icon.
 * Safe for trusted static template insertion; custom `className` is attribute-escaped.
 */
export function iconSvg(name: IconName, className?: string): string {
  const cls = buildClassList('ps-icon', className);
  const body = ICON_SPECS[name]
    .map((prim) => {
      const { tag, attrs } = primitiveToAttrs(prim);
      return serializeElement(tag, attrs);
    })
    .join('');

  return (
    `<svg xmlns="${SVG_NS}" viewBox="0 0 24 24" width="1em" height="1em"` +
    ` fill="none" stroke="currentColor" stroke-width="1.75"` +
    ` stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="4"` +
    ` class="${escapeAttr(cls)}" data-icon="${name}" aria-hidden="true" focusable="false">` +
    `${body}</svg>`
  );
}

/**
 * Creates a live `<svg>` DOM element for the requested icon using SVG namespace APIs
 * (zero `innerHTML` parsing).
 */
export function createIconElement(name: IconName, className?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '1em');
  svg.setAttribute('height', '1em');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'square');
  svg.setAttribute('stroke-linejoin', 'miter');
  svg.setAttribute('stroke-miterlimit', '4');
  svg.setAttribute('class', buildClassList('ps-icon', className));
  svg.setAttribute('data-icon', name);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  for (const prim of ICON_SPECS[name]) {
    const { tag, attrs } = primitiveToAttrs(prim);
    svg.appendChild(createSvgElement(tag, attrs));
  }

  return svg;
}

// ==================== Title Optical Prism Mark (64×48) ====================

interface StyledSvgNode {
  readonly tag: string;
  readonly attrs: ReadonlyArray<readonly [string, string]>;
}

/**
 * Pure hard-edged optical prism dispersion emblem for the title screen.
 * Uses CSS theme tokens only (zero gradients, zero blur filters) so it stays
 * razor-sharp and harmonizes across bloom / corona / umbra / fibre themes.
 */
const TITLE_PRISM_MARK_NODES: readonly StyledSvgNode[] = [
  // Left incident optical ray + aperture bracket
  {
    tag: 'line',
    attrs: [
      ['x1', '1.5'],
      ['y1', '24'],
      ['x2', '15.5'],
      ['y2', '24'],
      ['stroke', 'currentColor'],
      ['stroke-width', '1.75'],
    ],
  },
  {
    tag: 'polyline',
    attrs: [
      ['points', '5.5,19 2,19 2,29 5.5,29'],
      ['stroke', 'var(--hairline, currentColor)'],
      ['stroke-width', '1.2'],
    ],
  },
  // Top & bottom optical axis calibration ticks
  {
    tag: 'line',
    attrs: [
      ['x1', '28'],
      ['y1', '1.5'],
      ['x2', '28'],
      ['y2', '4.5'],
      ['stroke', 'var(--accent, currentColor)'],
      ['stroke-width', '1.35'],
    ],
  },
  {
    tag: 'line',
    attrs: [
      ['x1', '28'],
      ['y1', '43.5'],
      ['x2', '28'],
      ['y2', '46.5'],
      ['stroke', 'var(--accent, currentColor)'],
      ['stroke-width', '1.35'],
    ],
  },
  // Subtle right crystal refraction plane
  {
    tag: 'polygon',
    attrs: [
      ['points', '28,6 41.5,24 28,42 28,24'],
      ['fill', 'var(--accent, currentColor)'],
      ['fill-opacity', '0.16'],
      ['stroke', 'none'],
    ],
  },
  // Outer faceted optical diamond prism
  {
    tag: 'polygon',
    attrs: [
      ['points', '28,6 41.5,24 28,42 14.5,24'],
      ['stroke', 'var(--accent-bright, var(--accent, currentColor))'],
      ['stroke-width', '1.85'],
    ],
  },
  // Internal optical cut lines
  {
    tag: 'polyline',
    attrs: [
      ['points', '19.5,17.5 28,24 28,6'],
      ['stroke', 'currentColor'],
      ['stroke-width', '1.1'],
      ['opacity', '0.5'],
    ],
  },
  {
    tag: 'line',
    attrs: [
      ['x1', '28'],
      ['y1', '24'],
      ['x2', '28'],
      ['y2', '42'],
      ['stroke', 'currentColor'],
      ['stroke-width', '1.1'],
      ['opacity', '0.35'],
    ],
  },
  // Solid refractive crystal core
  {
    tag: 'polygon',
    attrs: [
      ['points', '28,19.5 32.5,24 28,28.5 23.5,24'],
      ['fill', 'var(--accent-bright, var(--accent, currentColor))'],
      ['stroke', 'none'],
    ],
  },
  // Three razor diverging dispersed beams on right
  {
    tag: 'line',
    attrs: [
      ['x1', '36.5'],
      ['y1', '17.5'],
      ['x2', '62'],
      ['y2', '8.5'],
      ['stroke', 'var(--accent-bright, var(--accent, currentColor))'],
      ['stroke-width', '1.85'],
    ],
  },
  {
    tag: 'line',
    attrs: [
      ['x1', '41.5'],
      ['y1', '24'],
      ['x2', '62.5'],
      ['y2', '24'],
      ['stroke', 'currentColor'],
      ['stroke-width', '1.75'],
    ],
  },
  {
    tag: 'line',
    attrs: [
      ['x1', '36.5'],
      ['y1', '30.5'],
      ['x2', '62'],
      ['y2', '39.5'],
      ['stroke', 'var(--accent-2, currentColor)'],
      ['stroke-width', '1.85'],
    ],
  },
  // Right-side optical vernier ticks at beam exits
  {
    tag: 'polygon',
    attrs: [
      ['points', '60.5,7 63,8.5 60.5,10'],
      ['fill', 'var(--accent-bright, var(--accent, currentColor))'],
      ['stroke', 'none'],
    ],
  },
  {
    tag: 'polygon',
    attrs: [
      ['points', '60.5,38 63,39.5 60.5,41'],
      ['fill', 'var(--accent-2, currentColor)'],
      ['stroke', 'none'],
    ],
  },
];

/**
 * Returns the sharp geometric prism-dispersion SVG mark displayed alongside the title logotype.
 */
export function buildTitlePrismMarkSvg(className?: string): string {
  const cls = buildClassList('ps-title-prism-mark', className);
  const body = TITLE_PRISM_MARK_NODES.map((n) => serializeElement(n.tag, n.attrs)).join('');
  return (
    `<svg xmlns="${SVG_NS}" viewBox="0 0 64 48" width="56" height="42"` +
    ` fill="none" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="4"` +
    ` class="${escapeAttr(cls)}" aria-hidden="true" focusable="false">` +
    `${body}</svg>`
  );
}

/**
 * Creates a live DOM `<svg>` element for the title prism-dispersion mark without `innerHTML`.
 */
export function createTitlePrismMarkElement(className?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 48');
  svg.setAttribute('width', '56');
  svg.setAttribute('height', '42');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke-linecap', 'square');
  svg.setAttribute('stroke-linejoin', 'miter');
  svg.setAttribute('stroke-miterlimit', '4');
  svg.setAttribute('class', buildClassList('ps-title-prism-mark', className));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  for (const node of TITLE_PRISM_MARK_NODES) {
    svg.appendChild(createSvgElement(node.tag, node.attrs));
  }

  return svg;
}
