export type BgmState = 'title' | 'combat' | 'boss' | 'silent';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const BPM_NORMAL = 128;
const BPM_BOSS = 134;

const MUFFLE_OPEN_HZ = 18000;
const MUFFLE_CLOSED_HZ = 480;
const MUFFLE_OPEN_Q = 0.7;
const MUFFLE_CLOSED_Q = 1.15;
const MUFFLE_CLOSED_GAIN = 0.58;
const PRESENCE_CARVE_HZ = 2600;
const PRESENCE_CARVE_Q = 0.9;
const NOISE_BUFFER_SEC = 1.0;

// 8-bar starport pad progression in D minor (changes every 2 bars = 32 steps):
// Dm9 -> Bbmaj7 -> Gm9 -> Am7sus4
const TITLE_CHORDS: readonly (readonly number[])[] = [
  [50, 57, 60, 64],
  [46, 53, 57, 62],
  [43, 50, 53, 57],
  [45, 52, 55, 62],
];
const TITLE_BASS_NOTES = [38, 34, 31, 33] as const;

// Sparse D minor pentatonic crystal harmonics over a 64-step cycle (-1 = rest)
const TITLE_CRYSTAL_MOTIF: Readonly<Record<number, number>> = {
  4: 74, // D5
  14: 81, // A5
  24: 79, // G5
  38: 77, // F5
  48: 84, // C6
  58: 81, // A5
};

// 4-bar D natural minor combat progression: Dm -> C -> Bb -> Am
const COMBAT_BAR_ROOTS = [38, 36, 34, 33] as const;
const COMBAT_BASS_OFFSETS = [0, 0, 12, 0, 0, 0, 12, 7, 0, 0, 12, 0, 0, 7, 12, 10] as const;
// Sidechain-shaped 16th velocities: lighter on kick downbeats (0, 4, 8, 12), driving on offbeats
const COMBAT_BASS_VEL = [
  0.55, 0.75, 1.0, 0.68,
  0.58, 0.75, 0.96, 0.72,
  0.55, 0.78, 1.0, 0.68,
  0.6, 0.82, 0.98, 0.76,
] as const;

// Ascending 16th-note prism arp per bar during Overdrive (8-step upward cascade repeated twice per bar)
const OVERDRIVE_ARP_BARS: readonly (readonly number[])[] = [
  [62, 65, 69, 72, 74, 77, 81, 84], // Dm9
  [60, 64, 67, 72, 74, 76, 79, 84], // Cadd9
  [58, 62, 65, 69, 70, 74, 77, 81], // Bbmaj7
  [57, 60, 64, 67, 69, 72, 76, 79], // Am7
];

// Wide sub-chord stabs for Overdrive pulse (triggers on steps 0, 6, 12)
const OVERDRIVE_STAB_CHORDS: readonly (readonly number[])[] = [
  [50, 57, 65], // Dm
  [48, 55, 64], // C
  [46, 53, 62], // Bb
  [45, 52, 60], // Am
];

// 4-bar D Phrygian Dominant boss bassline (strictly D-Eb-F#-G-A-Bb-C)
const BOSS_BASS_BARS: readonly (readonly number[])[] = [
  [38, 38, 39, 38, 38, 38, 42, 39, 38, 38, 39, 38, 45, 43, 42, 39],
  [39, 39, 42, 39, 38, 38, 46, 45, 43, 42, 39, 38, 38, 39, 42, 43],
  [34, 34, 46, 34, 34, 38, 42, 39, 36, 36, 48, 36, 38, 39, 42, 45],
  [38, 38, 50, 38, 39, 39, 51, 39, 42, 42, 45, 46, 48, 46, 45, 39],
];

// D Phrygian Dominant ascending arp overlay when Overdrive triggers during Boss
const BOSS_ARP_NOTES = [62, 63, 66, 67, 69, 70, 72, 74] as const;

// Boss low brass roots on bar 0 (D2) and bar 2 (Eb2)
const BOSS_BRASS_BAR_ROOTS: Readonly<Record<number, number>> = {
  0: 38,
  2: 39,
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/**
 * Zero-dependency Web Audio adaptive multi-layer procedural soundtrack engine.
 * Driven by a 25ms lookahead scheduler (120ms audio-clock horizon) with smooth state
 * transitions, intensity-driven filter modulation, overdrive arpeggio layering,
 * dark Phrygian boss scoring, and underwater low-pass muffling.
 */
export class AdaptiveBgmEngine {
  private ctx: AudioContext | null = null;
  private bgmBus: GainNode | null = null;
  private titleBus: GainNode | null = null;
  private overdriveBus: GainNode | null = null;
  private presenceCarveFilter: BiquadFilterNode | null = null;
  private muffleFilter: BiquadFilterNode | null = null;
  private muffleGain: GainNode | null = null;
  private stateGain: GainNode | null = null;
  private volumeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private timerId: number | null = null;
  private state: BgmState = 'silent';
  private intensity = 0.25;
  private smoothedIntensity = 0.25;
  private overdrive = false;
  private overdriveMix = 0;
  private muffled = false;
  private volume = 1.0;
  private paused = false;

  private activeBpm = BPM_NORMAL;
  private currentStep = 0;
  private nextNoteTime = 0;
  private schedulerPrimed = false;

  init(ctx: AudioContext, destination: AudioNode): void {
    if (this.ctx === ctx && this.bgmBus) return;
    if (this.ctx && this.ctx !== ctx) {
      this.dispose();
    }

    this.ctx = ctx;

    this.bgmBus = ctx.createGain();
    this.bgmBus.gain.value = 1.0;

    this.titleBus = ctx.createGain();
    this.titleBus.gain.value = this.state === 'title' ? 1.0 : 0.0001;
    this.titleBus.connect(this.bgmBus);

    this.overdriveBus = ctx.createGain();
    this.overdriveBus.gain.value = this.overdrive ? 1.0 : 0.0001;
    this.overdriveBus.connect(this.bgmBus);

    // Gentle presence pocket around 2.6kHz keeps high-intensity BGM clear of combat SFX cues
    this.presenceCarveFilter = ctx.createBiquadFilter();
    this.presenceCarveFilter.type = 'peaking';
    this.presenceCarveFilter.frequency.value = PRESENCE_CARVE_HZ;
    this.presenceCarveFilter.Q.value = PRESENCE_CARVE_Q;
    this.presenceCarveFilter.gain.value = this.computePresenceCarveDb();

    this.muffleFilter = ctx.createBiquadFilter();
    this.muffleFilter.type = 'lowpass';
    this.muffleFilter.frequency.value = this.clampFreq(
      this.muffled ? MUFFLE_CLOSED_HZ : MUFFLE_OPEN_HZ,
    );
    this.muffleFilter.Q.value = this.muffled ? MUFFLE_CLOSED_Q : MUFFLE_OPEN_Q;

    this.muffleGain = ctx.createGain();
    this.muffleGain.gain.value = this.muffled ? MUFFLE_CLOSED_GAIN : 1.0;

    this.stateGain = ctx.createGain();
    this.stateGain.gain.value = this.state === 'silent' ? 0.0 : 1.0;

    this.volumeGain = ctx.createGain();
    this.volumeGain.gain.value = this.volume <= 0 ? 0 : this.volume * this.volume;

    this.bgmBus.connect(this.presenceCarveFilter);
    this.presenceCarveFilter.connect(this.muffleFilter);
    this.muffleFilter.connect(this.muffleGain);
    this.muffleGain.connect(this.stateGain);
    this.stateGain.connect(this.volumeGain);
    this.volumeGain.connect(destination);

    this.noiseBuffer = this.createWhiteNoiseBuffer(ctx);
    this.activeBpm = this.state === 'boss' ? BPM_BOSS : BPM_NORMAL;
    this.smoothedIntensity = this.intensity;
    this.overdriveMix = this.overdrive ? 1 : 0;

    if (!this.paused && this.state !== 'silent') {
      this.startScheduler();
    }
  }

  setState(nextState: BgmState): void {
    if (this.state === nextState) return;
    const prevState = this.state;
    this.state = nextState;
    this.activeBpm = nextState === 'boss' ? BPM_BOSS : BPM_NORMAL;

    if (!this.ctx || !this.stateGain || !this.titleBus) return;
    const now = this.ctx.currentTime;

    if (nextState === 'silent') {
      this.stateGain.gain.setTargetAtTime(0, now, 0.08);
      this.titleBus.gain.setTargetAtTime(0.0001, now, 0.08);
      this.stopScheduler();
      return;
    }

    this.stateGain.gain.setTargetAtTime(1.0, now, 0.08);
    this.titleBus.gain.setTargetAtTime(nextState === 'title' ? 1.0 : 0.0001, now, 0.22);
    this.updatePresenceCarve(now);

    // Align downbeat cleanly when entering a new musical section without overlapping queued notes
    if (prevState === 'silent') {
      this.currentStep = 0;
      this.nextNoteTime = now + 0.04;
      this.schedulerPrimed = true;
      this.smoothedIntensity = this.intensity;
    } else if (prevState === 'title' || nextState === 'boss') {
      this.currentStep = 0;
      this.nextNoteTime = this.schedulerPrimed ? Math.max(this.nextNoteTime, now + 0.04) : now + 0.04;
      this.schedulerPrimed = true;
      if (prevState === 'title') {
        this.smoothedIntensity = this.intensity;
      }
    }

    if (!this.paused) {
      this.startScheduler();
    }
  }

  setIntensity(intensity01: number, overdrive: boolean): void {
    this.intensity = clamp01(intensity01);
    const prevOverdrive = this.overdrive;
    this.overdrive = overdrive;

    if (this.ctx && this.overdriveBus && prevOverdrive !== overdrive) {
      const now = this.ctx.currentTime;
      this.overdriveBus.gain.setTargetAtTime(
        overdrive ? 1.0 : 0.0001,
        now,
        overdrive ? 0.24 : 0.32,
      );
      this.updatePresenceCarve(now);
    }
  }

  setMuffled(muffled: boolean): void {
    if (this.muffled === muffled) return;
    this.muffled = muffled;

    if (!this.ctx || !this.muffleFilter || !this.muffleGain) return;
    const now = this.ctx.currentTime;
    const targetHz = this.clampFreq(muffled ? MUFFLE_CLOSED_HZ : MUFFLE_OPEN_HZ);
    const sweepSec = muffled ? 0.22 : 0.16;
    const freqParam = this.muffleFilter.frequency;
    const currentHz = this.clampFreq(Math.max(60, freqParam.value));

    // Exponential Hz ramp sweeps evenly across octaves for a warm underwater transition
    freqParam.cancelScheduledValues(now);
    freqParam.setValueAtTime(currentHz, now);
    freqParam.exponentialRampToValueAtTime(targetHz, now + sweepSec);

    const tc = muffled ? 0.08 : 0.055;
    this.muffleFilter.Q.setTargetAtTime(muffled ? MUFFLE_CLOSED_Q : MUFFLE_OPEN_Q, now, tc);
    this.muffleGain.gain.setTargetAtTime(muffled ? MUFFLE_CLOSED_GAIN : 1.0, now, tc);
  }

  setVolume(vol01: number): void {
    const v = clamp01(vol01);
    this.volume = v;
    if (!this.ctx || !this.volumeGain) return;
    const mapped = v <= 0 ? 0 : v * v;
    this.volumeGain.gain.setTargetAtTime(mapped, this.ctx.currentTime, 0.02);
  }

  /**
   * Returns current musical beat phase in [0, 1) synchronized to the audio clock,
   * where 0.0 aligns with each quarter-note downbeat. Returns 0 while silent or paused.
   */
  getBeatPhase(): number {
    if (
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.paused ||
      this.state === 'silent' ||
      !this.schedulerPrimed
    ) {
      return 0;
    }
    const stepDur = 60 / this.activeBpm / 4;
    const stepsAhead = (this.nextNoteTime - this.ctx.currentTime) / stepDur;
    const continuousStep = this.currentStep - stepsAhead;
    const rawBeat = continuousStep / 4;
    return ((rawBeat % 1) + 1) % 1;
  }

  pause(): void {
    this.paused = true;
    this.stopScheduler();
  }

  resume(): void {
    const wasPaused = this.paused;
    this.paused = false;
    if (!this.ctx || this.state === 'silent') return;
    if (!wasPaused && this.timerId !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.045;
    this.schedulerPrimed = true;
    this.startScheduler();
  }

  dispose(): void {
    this.stopScheduler();
    this.titleBus?.disconnect();
    this.overdriveBus?.disconnect();
    this.bgmBus?.disconnect();
    this.presenceCarveFilter?.disconnect();
    this.muffleFilter?.disconnect();
    this.muffleGain?.disconnect();
    this.stateGain?.disconnect();
    this.volumeGain?.disconnect();

    this.titleBus = null;
    this.overdriveBus = null;
    this.bgmBus = null;
    this.presenceCarveFilter = null;
    this.muffleFilter = null;
    this.muffleGain = null;
    this.stateGain = null;
    this.volumeGain = null;
    this.noiseBuffer = null;
    this.ctx = null;
    this.schedulerPrimed = false;
  }

  private computePresenceCarveDb(): number {
    if (this.state === 'title') return -1.2;
    if (this.state === 'boss') return this.overdrive ? -3.8 : -3.2;
    return this.overdrive ? -3.4 : -2.4;
  }

  private updatePresenceCarve(now: number): void {
    if (!this.presenceCarveFilter) return;
    this.presenceCarveFilter.gain.setTargetAtTime(this.computePresenceCarveDb(), now, 0.25);
  }

  private clampFreq(hz: number): number {
    if (!this.ctx) return hz;
    const maxHz = this.ctx.sampleRate * 0.45;
    return hz < 35 ? 35 : hz > maxHz ? maxHz : hz;
  }

  private createWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_BUFFER_SEC));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private startScheduler(): void {
    if (this.timerId !== null || !this.ctx) return;
    if (!this.schedulerPrimed || this.nextNoteTime < this.ctx.currentTime) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
      this.schedulerPrimed = true;
    }
    this.timerId = window.setInterval(() => {
      this.tickScheduler();
    }, LOOKAHEAD_MS);
    this.tickScheduler();
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private tickScheduler(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.paused || this.state === 'silent') return;

    const now = ctx.currentTime;
    // Prevent catch-up audio bursts after tab throttling or context stalls
    if (this.nextNoteTime < now - 0.15) {
      this.nextNoteTime = now + 0.035;
    }

    const stepDur = 60 / this.activeBpm / 4;
    let scheduled = 0;
    while (this.nextNoteTime < now + SCHEDULE_AHEAD_SEC && scheduled < 4) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 128;
      scheduled++;
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number): void {
    // Smoothly slew intensity & overdrive mix per 16th-note so filter openings breathe naturally
    const iDelta = this.intensity - this.smoothedIntensity;
    this.smoothedIntensity += iDelta * (iDelta > 0 ? 0.18 : 0.11);
    const odTarget = this.overdrive ? 1 : 0;
    const odDelta = odTarget - this.overdriveMix;
    this.overdriveMix += odDelta * (odDelta > 0 ? 0.22 : 0.14);

    if (this.state === 'title') {
      this.scheduleTitleStep(step, time, stepDur);
    } else if (this.state === 'combat') {
      this.scheduleCombatStep(step, time, stepDur);
    } else if (this.state === 'boss') {
      this.scheduleBossStep(step, time, stepDur);
    }
  }

  // ==================== State 1: Title / Starport ====================

  private scheduleTitleStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.titleBus) return;
    const stepIn64 = step % 64;

    // Warm dual-detuned pad chord changes every 2 bars (32 steps) across 8-bar cycle
    if (step % 32 === 0) {
      const chordIdx = Math.floor(step / 32) % TITLE_CHORDS.length;
      const chord = TITLE_CHORDS[chordIdx];
      const padDur = stepDur * 32;
      for (let i = 0; i < chord.length; i++) {
        this.triggerWarmPadVoice(midiToFreq(chord[i]), time, padDur, 0.055, this.titleBus);
      }
      // Subtle breathing sub anchor
      this.triggerSubPadAnchor(midiToFreq(TITLE_BASS_NOTES[chordIdx]), time, padDur * 0.9, 0.085);
    }

    // Sparse pentatonic crystal shimmer pings
    const crystalMidi = TITLE_CRYSTAL_MOTIF[stepIn64];
    if (crystalMidi !== undefined) {
      const pan = stepIn64 % 32 < 16 ? -0.32 : 0.32;
      this.triggerCrystalPing(midiToFreq(crystalMidi), time, 1.35, 0.075, pan);
    }
  }

  // ==================== State 2 & 3: Combat + Overdrive ====================

  private scheduleCombatStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.bgmBus) return;
    const stepInBar = step % 16;
    const bar = Math.floor((step % 64) / 16);
    const rootMidi = COMBAT_BAR_ROOTS[bar];
    const intensity = this.smoothedIntensity;
    const odMix = this.overdriveMix;

    // 1. Tight four-on-the-floor sub-kick (+ energetic syncopation at high intensity)
    if (stepInBar % 4 === 0) {
      this.triggerSubKick(time, 0.44);
    } else if (intensity > 0.65 && bar % 2 === 1 && stepInBar === 14) {
      this.triggerSubKick(time, 0.27);
    }

    // 2. Rolling 16th-note filtered sawtooth bassline with silky smoothed filter envelope
    const bassMidi = rootMidi + COMBAT_BASS_OFFSETS[stepInBar];
    const bassGain = 0.19 * COMBAT_BASS_VEL[stepInBar] * (0.82 + intensity * 0.22);
    const baseCutoff = 220 + intensity * 980 + odMix * 220;
    const peakCutoff = 540 + intensity * 2350 + odMix * 580;
    const filterQ = 1.6 + intensity * 1.45 + odMix * 0.35;
    this.triggerFilteredSawBass(
      midiToFreq(bassMidi),
      time,
      stepDur * 0.86,
      bassGain,
      baseCutoff,
      peakCutoff,
      filterQ,
    );

    // 3. Crisp noise-filtered hi-hats (density & brightness grow smoothly with intensity)
    const isOffbeat8th = stepInBar % 4 === 2;
    if (isOffbeat8th) {
      const isOpen = (intensity > 0.58 || this.overdrive) && (stepInBar === 2 || stepInBar === 10);
      this.triggerHiHat(time, isOpen ? 0.088 : 0.03, 0.088 + intensity * 0.052, isOpen);
    } else if (intensity > 0.25 && stepInBar % 2 === 1) {
      const ghostScale = Math.min(1, (intensity - 0.25) / 0.5);
      this.triggerHiHat(time, 0.022, 0.046 * ghostScale, false);
    }

    // 4. Crisp electronic clap/snare backbeat fades in above mid intensity
    if ((stepInBar === 4 || stepInBar === 12) && (intensity > 0.42 || odMix > 0.08)) {
      const baseEnergy = intensity > 0.42 ? Math.min(1, (intensity - 0.42) / 0.55) : 0;
      const snareEnergy = Math.max(baseEnergy, odMix * 0.82);
      this.triggerElecSnare(time, 0.15 * snareEnergy, false);
    }

    // 5. Overdrive climax layer: high-speed ascending 16th prism arp + wide sub-chord pulse
    if ((this.overdrive || odMix > 0.04) && this.overdriveBus) {
      const arpNotes = OVERDRIVE_ARP_BARS[bar];
      const arpMidi = arpNotes[stepInBar % arpNotes.length];
      const pan = stepInBar % 2 === 0 ? -0.38 : 0.38;
      this.triggerPrismArp(midiToFreq(arpMidi), time, stepDur * 0.82, 0.105, pan, odMix);

      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 12) {
        const stabChord = OVERDRIVE_STAB_CHORDS[bar];
        this.triggerWideChordPulse(stabChord, time, stepDur * 2.6, 0.046, odMix);
      }
    }
  }

  // ==================== State 4: Boss (134 BPM Phrygian) ====================

  private scheduleBossStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.bgmBus) return;
    const stepInBar = step % 16;
    const bar = Math.floor((step % 64) / 16);
    const intensity = this.smoothedIntensity;
    const odMix = this.overdriveMix;

    // 1. Heavy driving kick + oppressive double-kick syncopation
    if (stepInBar % 4 === 0 || stepInBar === 10) {
      this.triggerSubKick(time, stepInBar === 10 ? 0.33 : 0.47);
    } else if (bar % 2 === 1 && stepInBar === 14) {
      this.triggerSubKick(time, 0.31);
    }

    // 2. Dark D Phrygian Dominant heavy bass ostinato (focused low-mid punch, clear upper-mid pocket)
    const bassMidi = BOSS_BASS_BARS[bar][stepInBar];
    const accent = stepInBar % 4 === 2 || stepInBar === 0 || stepInBar === 12 ? 1.0 : 0.72;
    const bassBaseHz = 290 + intensity * 950 + odMix * 180;
    const bassPeakHz = 920 + intensity * 2150 + odMix * 450;
    const bassQ = 2.1 + intensity * 0.9;
    this.triggerFilteredSawBass(
      midiToFreq(bassMidi),
      time,
      stepDur * 0.88,
      0.215 * accent,
      bassBaseHz,
      bassPeakHz,
      bassQ,
    );

    // 3. Double-tension electronic snare (backbeat + syncopated double-time pressure + bar-end fill)
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerElecSnare(time, 0.23, true);
    } else if (stepInBar === 7 || stepInBar === 14) {
      this.triggerElecSnare(time, 0.12, false);
    } else if (bar === 3 && (stepInBar === 13 || stepInBar === 15)) {
      this.triggerElecSnare(time, 0.155, false);
    }

    // 4. Relentless crisp 16th-note metallic hi-hat
    const isOpen = stepInBar === 2 || stepInBar === 10;
    this.triggerHiHat(time, isOpen ? 0.08 : 0.025, isOpen ? 0.112 : 0.064, isOpen);

    // 5. Low brassy detuned sawtooth sweep on bar 0 (D2) and bar 2 (Eb2)
    if (stepInBar === 0) {
      const brassRoot = BOSS_BRASS_BAR_ROOTS[bar];
      if (brassRoot !== undefined) {
        this.triggerBossBrassSweep(midiToFreq(brassRoot), time, stepDur * 14, 0.115);
      }
    }

    // 6. Optional Phrygian overdrive arp when player hits Overdrive during Boss
    if ((this.overdrive || odMix > 0.04) && this.overdriveBus) {
      const arpMidi = BOSS_ARP_NOTES[stepInBar % BOSS_ARP_NOTES.length];
      const pan = stepInBar % 2 === 0 ? -0.35 : 0.35;
      this.triggerPrismArp(midiToFreq(arpMidi), time, stepDur * 0.78, 0.09, pan, odMix);
    }
  }

  // ==================== Synthesis Voices (Zero-Click, Auto-Reclaimed) ====================

  private triggerWarmPadVoice(
    freq: number,
    time: number,
    duration: number,
    gain: number,
    target: AudioNode,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const oscTri = ctx.createOscillator();
    const oscSin = ctx.createOscillator();
    oscTri.type = 'triangle';
    oscSin.type = 'sine';
    oscTri.frequency.setValueAtTime(freq, time);
    oscSin.frequency.setValueAtTime(freq, time);
    oscTri.detune.setValueAtTime(-5, time);
    oscSin.detune.setValueAtTime(5, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.clampFreq(860), time);
    filter.Q.setValueAtTime(0.65, time);

    const env = ctx.createGain();
    const attack = Math.min(0.95, duration * 0.3);
    const release = 1.25;
    const endTime = time + duration + release;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + attack);
    env.gain.setValueAtTime(gain * 0.9, time + duration);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscTri.connect(filter);
    oscSin.connect(filter);
    filter.connect(env);
    env.connect(target);

    oscTri.start(time);
    oscSin.start(time);
    oscTri.stop(endTime + 0.02);
    oscSin.stop(endTime + 0.02);
    oscTri.onended = () => {
      oscTri.disconnect();
      oscSin.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }

  private triggerSubPadAnchor(freq: number, time: number, duration: number, gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.titleBus) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const env = ctx.createGain();
    const endTime = time + duration;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(env);
    env.connect(this.titleBus);

    osc.start(time);
    osc.stop(endTime + 0.02);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  private triggerCrystalPing(
    freq: number,
    time: number,
    duration: number,
    gain: number,
    pan: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.titleBus) return;

    const oscMain = ctx.createOscillator();
    const oscOct = ctx.createOscillator();
    oscMain.type = 'sine';
    oscOct.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, time);
    oscOct.frequency.setValueAtTime(freq * 2, time);

    const octGain = ctx.createGain();
    octGain.gain.setValueAtTime(0.22, time);

    const env = ctx.createGain();
    const endTime = time + duration;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscMain.connect(env);
    oscOct.connect(octGain);
    octGain.connect(env);

    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, time);
      env.connect(panner);
      panner.connect(this.titleBus);
    } else {
      env.connect(this.titleBus);
    }

    oscMain.start(time);
    oscOct.start(time);
    oscMain.stop(endTime + 0.02);
    oscOct.stop(endTime + 0.02);
    oscMain.onended = () => {
      oscMain.disconnect();
      oscOct.disconnect();
      octGain.disconnect();
      env.disconnect();
      panner?.disconnect();
    };
  }

  private triggerSubKick(time: number, gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(116, time);
    osc.frequency.exponentialRampToValueAtTime(43, time + 0.078);

    const env = ctx.createGain();
    const endTime = time + 0.185;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(env);
    env.connect(this.bgmBus);

    osc.start(time);
    osc.stop(endTime + 0.015);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  private triggerFilteredSawBass(
    freq: number,
    time: number,
    duration: number,
    gain: number,
    baseCutoff: number,
    peakCutoff: number,
    q: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus) return;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(q, time);
    filter.frequency.setValueAtTime(this.clampFreq(peakCutoff), time);
    filter.frequency.exponentialRampToValueAtTime(
      this.clampFreq(baseCutoff),
      time + duration * 0.92,
    );

    const env = ctx.createGain();
    const endTime = time + duration + 0.015;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.bgmBus);

    osc.start(time);
    osc.stop(endTime + 0.015);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }

  private triggerHiHat(time: number, decay: number, gain: number, open: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(this.clampFreq(open ? 7100 : 8200), time);
    filter.Q.setValueAtTime(open ? 1.15 : 0.95, time);

    const env = ctx.createGain();
    const endTime = time + decay;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.bgmBus);

    // Random offset into shared noise buffer avoids identical transient repetition
    const offset = Math.random() * Math.max(0.01, NOISE_BUFFER_SEC - decay - 0.05);
    src.start(time, offset, decay + 0.02);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }

  private triggerElecSnare(time: number, gain: number, heavy: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus || !this.noiseBuffer) return;

    const noiseDur = heavy ? 0.16 : 0.11;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(this.clampFreq(heavy ? 1750 : 2150), time);
    bp.Q.setValueAtTime(1.05, time);

    const noiseEnv = ctx.createGain();
    noiseEnv.gain.setValueAtTime(0.0001, time);
    noiseEnv.gain.linearRampToValueAtTime(gain, time + 0.003);
    noiseEnv.gain.exponentialRampToValueAtTime(0.0001, time + noiseDur);

    noiseSrc.connect(bp);
    bp.connect(noiseEnv);
    noiseEnv.connect(this.bgmBus);

    const offset = Math.random() * Math.max(0.01, NOISE_BUFFER_SEC - noiseDur - 0.05);
    noiseSrc.start(time, offset, noiseDur + 0.02);
    noiseSrc.onended = () => {
      noiseSrc.disconnect();
      bp.disconnect();
      noiseEnv.disconnect();
    };

    // Punchy triangle snare body
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(heavy ? 210 : 235, time);
    body.frequency.exponentialRampToValueAtTime(112, time + 0.065);

    const bodyEnv = ctx.createGain();
    const bodyEnd = time + 0.09;
    bodyEnv.gain.setValueAtTime(0.0001, time);
    bodyEnv.gain.linearRampToValueAtTime(gain * (heavy ? 0.85 : 0.55), time + 0.002);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, bodyEnd);

    body.connect(bodyEnv);
    bodyEnv.connect(this.bgmBus);

    body.start(time);
    body.stop(bodyEnd + 0.015);
    body.onended = () => {
      body.disconnect();
      bodyEnv.disconnect();
    };
  }

  private triggerPrismArp(
    freq: number,
    time: number,
    duration: number,
    gain: number,
    pan: number,
    odMix = 1,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.overdriveBus) return;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.85, time);
    const peakHz = 2400 + odMix * 1650;
    const endHz = 860 + odMix * 240;
    filter.frequency.setValueAtTime(this.clampFreq(peakHz), time);
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(endHz), time + duration);

    const env = ctx.createGain();
    const endTime = time + duration + 0.02;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(filter);
    filter.connect(env);

    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, time);
      env.connect(panner);
      panner.connect(this.overdriveBus);
    } else {
      env.connect(this.overdriveBus);
    }

    osc.start(time);
    osc.stop(endTime + 0.015);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
      panner?.disconnect();
    };
  }

  private triggerWideChordPulse(
    midiNotes: readonly number[],
    time: number,
    duration: number,
    gainPerVoice: number,
    odMix = 1,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.overdriveBus) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.15, time);
    filter.frequency.setValueAtTime(this.clampFreq(1500 + odMix * 1100), time);
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(680), time + duration);

    const env = ctx.createGain();
    const endTime = time + duration + 0.03;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPerVoice, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    filter.connect(env);
    env.connect(this.overdriveBus);

    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < midiNotes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midiNotes[i]), time);
      osc.detune.setValueAtTime((i - 1) * 7, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(endTime + 0.015);
      oscs.push(osc);
    }

    oscs[0].onended = () => {
      for (let i = 0; i < oscs.length; i++) {
        oscs[i].disconnect();
      }
      filter.disconnect();
      env.disconnect();
    };
  }

  private triggerBossBrassSweep(freq: number, time: number, duration: number, gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmBus) return;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscOct = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscOct.type = 'sawtooth';

    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq, time);
    oscOct.frequency.setValueAtTime(freq * 2, time);
    oscA.detune.setValueAtTime(-9, time);
    oscB.detune.setValueAtTime(9, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.4, time);
    filter.frequency.setValueAtTime(this.clampFreq(180), time);
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(1380), time + duration * 0.38);
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(290), time + duration);

    const env = ctx.createGain();
    const endTime = time + duration + 0.12;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.12);
    env.gain.setValueAtTime(gain * 0.85, time + duration * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscA.connect(filter);
    oscB.connect(filter);
    oscOct.connect(filter);
    filter.connect(env);
    env.connect(this.bgmBus);

    oscA.start(time);
    oscB.start(time);
    oscOct.start(time);
    oscA.stop(endTime + 0.02);
    oscB.stop(endTime + 0.02);
    oscOct.stop(endTime + 0.02);
    oscA.onended = () => {
      oscA.disconnect();
      oscB.disconnect();
      oscOct.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }
}
