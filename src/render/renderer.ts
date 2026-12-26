import { ThemePalette } from '../config/themes.ts';
import { GameSimulation, InputState } from '../sim/simulation.ts';
import { VisualIntensity } from '../storage/records.ts';
import { VisualSettings } from '../storage/visualSettings.ts';
import { Canvas2DRenderer } from './canvas2dRenderer.ts';
import { WebGL2Renderer } from './webglRenderer.ts';

export interface IRenderer {
  readonly backend: 'webgl2' | 'canvas2d';
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  render(sim: GameSimulation, theme: ThemePalette, input: InputState): void;
  triggerDistortion(worldX: number, worldY: number, radius: number, strength?: number): void;
  triggerSpaceRipple(
    worldX: number,
    worldY: number,
    maxRadius: number,
    strength?: number,
    hue?: number,
  ): void;
  triggerChroma(amount: number): void;
  setVisualIntensity(level: VisualIntensity): void;
  setVisualSettings(settings: VisualSettings): void;
  dispose(): void;
}

export function createRenderer(canvas: HTMLCanvasElement): IRenderer {
  try {
    return new WebGL2Renderer(canvas);
  } catch (err) {
    console.warn('[PrismSurge] WebGL2 unavailable, falling back to Canvas2D:', err);
    return new Canvas2DRenderer(canvas);
  }
}
