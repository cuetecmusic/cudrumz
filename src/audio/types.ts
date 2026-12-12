export type FilterType = 'lowpass' | 'highpass';

export type SampleCategory =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'closedHat'
  | 'openHat'
  | 'tom'
  | 'perc'
  | 'synth';

export interface SampleDef {
  id: string;
  name: string;
  shortName: string;
  category: SampleCategory;
  kit: string;
  isCustom?: boolean;
}

export interface StepCell {
  active: boolean;
  accent: boolean;
  probability?: number; // 0.25, 0.5, 0.75, or 1 (undefined = 100%)
}

export interface PartFilter {
  cutoff: number; // 80 - 18000 Hz
  resonance: number; // 0.5 - 18
  egInt: number; // -1 to +1 filter envelope depth
}

export interface PartModulation {
  speed: number; // 0.5 - 18 Hz
  depth: number; // 0 - 1
  dest: 'cutoff' | 'pitch';
}

export interface DrumPart {
  id: number;
  name: string;
  shortLabel: string;
  sampleId: string;
  level: number; // 0 - 1
  pan: number; // -1 to 1
  pitch: number; // -12 to +12 semitones
  attack: number; // 0 to 1 (0 = snappy 1ms, 1 = soft 120ms)
  decay: number; // 0.05 to 1.0 (envelope scale)
  drive: number; // 0 to 1 (per-part saturation / crunch)
  reverbSend: number; // 0 to 1
  delaySend: number; // 0 to 1
  chorusSend: number; // 0 to 1
  ifxOn: boolean; // per-part Insert FX enable
  filter: PartFilter;
  modulation: PartModulation;
  mute: boolean;
  solo: boolean;
  sampleStart?: number; // 0 to 0.95 normalized trim start
  sampleEnd?: number; // 0.05 to 1 normalized trim end
  steps: StepCell[]; // always length 64, active loop uses pattern.stepCount (1 - 64)
}

export type InsertFxType = 'delay' | 'reverb' | 'filter' | 'chorus';

export interface EffectsState {
  activeIfx: InsertFxType;
  delay: {
    enabled: boolean;
    time: number; // 0.06 - 0.65 sec
    feedback: number; // 0 - 0.85
    mix: number; // 0 - 1
  };
  reverb: {
    enabled: boolean;
    decay: number; // 0.3 - 3.5 sec
    mix: number; // 0 - 1
  };
  chorus: {
    enabled: boolean;
    rate: number; // 0.2 - 6 Hz
    depth: number; // 0 - 1
    mix: number; // 0 - 1
  };
  masterFilter: {
    type: FilterType;
    cutoff: number; // 80 - 18000 Hz
    resonance: number; // 0.5 - 14
  };
  masterVolume: number; // 0 - 1
}

export type RandomStyle =
  | 'smart'
  | 'techno'
  | 'minimal'
  | 'electro'
  | 'house'
  | 'deephouse'
  | 'techhouse'
  | 'melodic'
  | 'hardtechno'
  | 'garage'
  | 'breakbeat'
  | 'jungle'
  | 'dnb'
  | 'dub'
  | 'poly'
  | 'acid606'
  | 'synthpop'
  | 'miami'
  | 'afro'
  | 'afro68'
  | 'amapiano'
  | 'trap'
  | 'drill'
  | 'phonk'
  | 'jersey'
  | 'reggaeton'
  | 'hyperpop'
  | 'chiptune'
  | 'industrial'
  | 'lofi'
  | 'oddmeter'
  | 'euclidean'
  | 'chaos';

export interface PatternState {
  id: string;
  name: string;
  bpm: number;
  swing: number; // 0 - 0.55
  humanize?: number; // 0 - 1 (subtle timing, velocity & micro-pitch feel)
  stepCount: number; // 1 - 64
  parts: DrumPart[];
  effects: EffectsState;
}

export type XyPadTarget =
  | 'touchScale'
  | 'masterFx'
  | 'ifxDelay'
  | 'ifxReverb'
  | 'ifxFilter'
  | 'ifxChorus'
  | 'loopHpFilter'
  | 'loopLpFilter'
  | 'loopDualFilter'
  | 'loopDelay'
  | 'loopFlanger'
  | 'loopReverb'
  | 'loopFlangerReverb';

export type LoopStutterMode = 'none' | '1/8' | '1/16' | '1/32';

export interface LoopFxState {
  hpFilter: boolean;
  lpFilter: boolean;
  hpCutoff: number; // 60 - 6500 Hz
  lpCutoff: number; // 120 - 16000 Hz
  filterResonance: number; // 0.7 - 11
  stutter: LoopStutterMode;
  delay: boolean;
  flanger: boolean;
  reverb: boolean;
}

export type SkinId = 'classic' | 'cream';

export type RecordPhase = 'idle' | 'count-in' | 'recording';

export interface RecordedTake {
  blob: Blob;
  patternName: string;
  bpm: number;
  stepCount: number;
  durationSec: number;
  createdAt: number;
}


