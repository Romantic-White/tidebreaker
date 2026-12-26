/// <reference types="vite/client" />

declare module 'zzfx' {
  export interface ZzfxEngine {
    volume: number;
    sampleRate: number;
    audioContext: AudioContext;
    play(...parameters: (number | undefined)[]): AudioBufferSourceNode;
    playSamples(
      sampleChannels: Float32Array[],
      volumeScale?: number,
      rate?: number,
      pan?: number,
      loop?: boolean,
    ): AudioBufferSourceNode;
    buildSamples(...parameters: (number | undefined)[]): Float32Array;
    getNote(semitoneOffset?: number, rootNoteFrequency?: number): number;
  }

  export const ZZFX: ZzfxEngine;
  export function zzfx(...parameters: (number | undefined)[]): AudioBufferSourceNode;
}
