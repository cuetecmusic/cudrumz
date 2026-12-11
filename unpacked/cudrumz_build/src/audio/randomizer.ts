import { BUILTIN_SAMPLES } from './sampleBank';
import { DrumPart, EffectsState, PatternState, RandomStyle, SampleCategory, StepCell } from './types';

export const MAX_STEPS = 64;

function emptySteps(): StepCell[] {
  return Array.from({ length: MAX_STEPS }, () => ({ active: false, accent: false }));
}

function stepsFromMask(mask: number[], accentMask: number[] = []): StepCell[] {
  return Array.from({ length: MAX_STEPS }, (_, idx) => {
    const srcIdx = idx < 16 ? idx : -1;
    return {
      active: srcIdx >= 0 && mask[srcIdx] === 1,
      accent: srcIdx >= 0 && accentMask[srcIdx] === 1,
    };
  });
}

export function normalizePatternSteps(p: PatternState): PatternState {
  const stepCount = Math.max(1, Math.min(MAX_STEPS, p.stepCount || 16));
  const rawHumanize = p.humanize;
  const normalizedHumanize =
    typeof rawHumanize === 'number' && Number.isFinite(rawHumanize)
      ? Math.max(0, Math.min(1, rawHumanize))
      : 0;
  const needsHumanizeNorm = rawHumanize !== normalizedHumanize;
  const rawIfx = p.effects?.activeIfx as string | undefined;
  const normalizedIfx = rawIfx === 'bitcrush' || !rawIfx ? 'filter' : p.effects.activeIfx;
  const needsIfxMigration = rawIfx !== normalizedIfx;
  const needsPad = p.parts.some((part) => part.steps.length < MAX_STEPS);
  if (!needsPad && !needsIfxMigration && !needsHumanizeNorm && stepCount === p.stepCount) return p;

  return {
    ...p,
    stepCount,
    humanize: normalizedHumanize,
    effects: needsIfxMigration
      ? {
          ...p.effects,
          activeIfx: normalizedIfx,
        }
      : p.effects,
    parts: p.parts.map((part) => {
      if (part.steps.length >= MAX_STEPS) return part;
      const padded = Array.from({ length: MAX_STEPS }, (_, idx) =>
        part.steps[idx] ? { ...part.steps[idx] } : { active: false, accent: false }
      );
      return { ...part, steps: padded };
    }),
  };
}

export function updatePatternStepCount(p: PatternState, nextCount: number): PatternState {
  const clamped = Math.max(1, Math.min(MAX_STEPS, Math.round(nextCount)));
  const normalized = normalizePatternSteps(p);
  if (clamped <= normalized.stepCount) {
    return { ...normalized, stepCount: clamped };
  }

  // If bars beyond the old stepCount are completely untouched, tile bar 1 (steps 0..15)
  // into newly revealed bars so extending from 16 to 32/64 steps keeps grooving immediately.
  const prevBars = Math.ceil(normalized.stepCount / 16);
  const nextBars = Math.ceil(clamped / 16);
  if (nextBars <= prevBars) {
    return { ...normalized, stepCount: clamped };
  }

  const checkFrom = prevBars * 16;
  const checkTo = nextBars * 16;
  const hasEditsInNewBars = normalized.parts.some((part) =>
    part.steps.slice(checkFrom, checkTo).some((c) => c.active)
  );

  if (hasEditsInNewBars) {
    return { ...normalized, stepCount: clamped };
  }

  return {
    ...normalized,
    stepCount: clamped,
    parts: normalized.parts.map((part) => {
      const nextSteps = part.steps.map((cell, idx) => {
        if (idx >= checkFrom && idx < checkTo) {
          const src = part.steps[idx % 16];
          return src ? { ...src } : cell;
        }
        return cell;
      });
      return { ...part, steps: nextSteps };
    }),
  };
}

export function createDefaultEffects(): EffectsState {
  return {
    activeIfx: 'delay',
    delay: {
      enabled: true,
      time: 0.28,
      feedback: 0.36,
      mix: 0.24,
    },
    reverb: {
      enabled: true,
      decay: 1.4,
      mix: 0.22,
    },
    chorus: {
      enabled: false,
      rate: 1.4,
      depth: 0.45,
      mix: 0.28,
    },
    masterFilter: {
      type: 'lowpass',
      cutoff: 17500,
      resonance: 1.1,
    },
    masterVolume: 0.85,
  };
}

export function createZeroEffects(): EffectsState {
  return {
    activeIfx: 'delay',
    delay: {
      enabled: false,
      time: 0.28,
      feedback: 0,
      mix: 0,
    },
    reverb: {
      enabled: false,
      decay: 0.3,
      mix: 0,
    },
    chorus: {
      enabled: false,
      rate: 0.2,
      depth: 0,
      mix: 0,
    },
    masterFilter: {
      type: 'lowpass',
      cutoff: 18000,
      resonance: 0.5,
    },
    masterVolume: 0.85,
  };
}

export function createDefaultParts(): DrumPart[] {
  return [
    {
      id: 0,
      name: 'Kick',
      shortLabel: 'KICK',
      sampleId: 'bd-909',
      level: 0.92,
      pan: 0,
      pitch: 0,
      attack: 0,
      decay: 0.9,
      drive: 0.08,
      reverbSend: 0,
      delaySend: 0,
      chorusSend: 0,
      mfxSend: true,
      ifxOn: false,
      filter: { type: 'lowpass', cutoff: 14000, resonance: 1.0, egInt: 0 },
      modulation: { speed: 4.5, depth: 0, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 1,
      name: 'Snare',
      shortLabel: 'SNARE',
      sampleId: 'sd-909',
      level: 0.82,
      pan: -0.05,
      pitch: 0,
      attack: 0,
      decay: 0.85,
      drive: 0.05,
      reverbSend: 0.28,
      delaySend: 0.08,
      chorusSend: 0,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'lowpass', cutoff: 15500, resonance: 1.2, egInt: 0 },
      modulation: { speed: 4.5, depth: 0, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 2,
      name: 'Clap',
      shortLabel: 'CLAP',
      sampleId: 'cp-909',
      level: 0.76,
      pan: 0.08,
      pitch: 0,
      attack: 0,
      decay: 0.82,
      drive: 0.04,
      reverbSend: 0.36,
      delaySend: 0.18,
      chorusSend: 0.15,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'highpass', cutoff: 260, resonance: 1.0, egInt: 0 },
      modulation: { speed: 3.2, depth: 0, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 3,
      name: 'Closed Hat',
      shortLabel: 'C.HAT',
      sampleId: 'ch-909',
      level: 0.68,
      pan: -0.22,
      pitch: 0,
      attack: 0,
      decay: 0.7,
      drive: 0,
      reverbSend: 0.12,
      delaySend: 0.15,
      chorusSend: 0,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'highpass', cutoff: 1200, resonance: 1.4, egInt: 0 },
      modulation: { speed: 6.0, depth: 0, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 4,
      name: 'Open Hat',
      shortLabel: 'O.HAT',
      sampleId: 'oh-909',
      level: 0.64,
      pan: 0.24,
      pitch: 0,
      attack: 0,
      decay: 0.75,
      drive: 0,
      reverbSend: 0.24,
      delaySend: 0.14,
      chorusSend: 0.12,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'highpass', cutoff: 950, resonance: 1.2, egInt: 0 },
      modulation: { speed: 5.0, depth: 0, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 5,
      name: 'Tom',
      shortLabel: 'TOM',
      sampleId: 'tm-low',
      level: 0.78,
      pan: -0.18,
      pitch: 0,
      attack: 0,
      decay: 0.82,
      drive: 0.06,
      reverbSend: 0.2,
      delaySend: 0.22,
      chorusSend: 0,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'lowpass', cutoff: 9500, resonance: 1.5, egInt: 0.15 },
      modulation: { speed: 4.0, depth: 0, dest: 'pitch' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 6,
      name: 'Percussion',
      shortLabel: 'PERC',
      sampleId: 'pc-cowbell',
      level: 0.65,
      pan: 0.3,
      pitch: 0,
      attack: 0,
      decay: 0.75,
      drive: 0.05,
      reverbSend: 0.32,
      delaySend: 0.42,
      chorusSend: 0.22,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'bandpass', cutoff: 2100, resonance: 2.2, egInt: 0.2 },
      modulation: { speed: 5.5, depth: 0, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
    {
      id: 7,
      name: 'Synth / Clave',
      shortLabel: 'SYNTH',
      sampleId: 'sy-dub',
      level: 0.72,
      pan: 0,
      pitch: 0,
      attack: 0.04,
      decay: 0.85,
      drive: 0.12,
      reverbSend: 0.55,
      delaySend: 0.52,
      chorusSend: 0.4,
      mfxSend: true,
      ifxOn: true,
      filter: { type: 'lowpass', cutoff: 2400, resonance: 3.4, egInt: 0.35 },
      modulation: { speed: 3.6, depth: 0.18, dest: 'cutoff' },
      mute: false,
      solo: false,
      steps: emptySteps(),
    },
  ];
}

export function createEmptyInitPattern(): PatternState {
  const cleanParts = createDefaultParts().map((part) => ({
    ...part,
    drive: 0,
    reverbSend: 0,
    delaySend: 0,
    chorusSend: 0,
    mfxSend: false,
    ifxOn: false,
    filter: {
      type: 'lowpass' as const,
      cutoff: 18000,
      resonance: 0.5,
      egInt: 0,
    },
    modulation: {
      speed: 4.5,
      depth: 0,
      dest: 'cutoff' as const,
    },
  }));

  return {
    id: 'init-00',
    name: 'init pattern',
    bpm: 126,
    swing: 0,
    humanize: 0,
    stepCount: 16,
    parts: cleanParts,
    effects: createZeroEffects(),
  };
}

export const FACTORY_PRESETS: PatternState[] = (() => {
  // 001: Magician 1 (Classic Electribe Blue opener!)
  const p0Parts = createDefaultParts();
  p0Parts[0].sampleId = 'bd-electribe';
  p0Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p0Parts[1].sampleId = 'sd-909';
  p0Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p0Parts[2].sampleId = 'cp-electro';
  p0Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
  p0Parts[3].sampleId = 'ch-909';
  p0Parts[3].steps = stepsFromMask([1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p0Parts[4].sampleId = 'oh-909';
  p0Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p0Parts[5].sampleId = 'tm-conga';
  p0Parts[5].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0]);
  p0Parts[6].sampleId = 'pc-clave';
  p0Parts[6].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0]);
  p0Parts[7].sampleId = 'sy-dub';
  p0Parts[7].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

  // 002: Berlin Minimal
  const p1Parts = createDefaultParts();
  p1Parts[0].sampleId = 'bd-industrial';
  p1Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p1Parts[1].sampleId = 'sd-rim';
  p1Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0]);
  p1Parts[2].sampleId = 'cp-snap';
  p1Parts[2].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p1Parts[3].sampleId = 'ch-glitch';
  p1Parts[3].steps = stepsFromMask([0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1]);
  p1Parts[4].sampleId = 'oh-ride';
  p1Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p1Parts[5].sampleId = 'tm-low';
  p1Parts[5].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0]);
  p1Parts[6].sampleId = 'pc-fm';
  p1Parts[6].steps = stepsFromMask([0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
  p1Parts[7].sampleId = 'sy-sub';
  p1Parts[7].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  // 003: Electro 808
  const p2Parts = createDefaultParts();
  p2Parts[0].sampleId = 'bd-808';
  p2Parts[0].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  p2Parts[1].sampleId = 'sd-analog';
  p2Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p2Parts[2].sampleId = 'cp-909';
  p2Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
  p2Parts[3].sampleId = 'ch-808';
  p2Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
  p2Parts[4].sampleId = 'oh-808';
  p2Parts[4].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1]);
  p2Parts[5].sampleId = 'tm-conga';
  p2Parts[5].steps = stepsFromMask([0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  p2Parts[6].sampleId = 'pc-cowbell';
  p2Parts[6].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p2Parts[7].sampleId = 'sy-acid';
  p2Parts[7].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0]);

  // 004: Detroit 909 House
  const p3Parts = createDefaultParts();
  p3Parts[0].sampleId = 'bd-909';
  p3Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  p3Parts[1].sampleId = 'sd-909';
  p3Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0]);
  p3Parts[2].sampleId = 'cp-909';
  p3Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p3Parts[3].sampleId = 'ch-shaker';
  p3Parts[3].steps = stepsFromMask([0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1]);
  p3Parts[4].sampleId = 'oh-909';
  p3Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p3Parts[5].sampleId = 'tm-mid';
  p3Parts[5].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0]);
  p3Parts[6].sampleId = 'pc-clave';
  p3Parts[6].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0]);
  p3Parts[7].sampleId = 'sy-dub';
  p3Parts[7].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  // 005: Acid Breaks
  const p4Parts = createDefaultParts();
  p4Parts[0].sampleId = 'bd-909';
  p4Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p4Parts[1].sampleId = 'sd-break';
  p4Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p4Parts[2].sampleId = 'cp-noise';
  p4Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p4Parts[3].sampleId = 'ch-909';
  p4Parts[3].steps = stepsFromMask([1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0]);
  p4Parts[4].sampleId = 'oh-crash';
  p4Parts[4].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  p4Parts[5].sampleId = 'tm-low';
  p4Parts[5].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0]);
  p4Parts[6].sampleId = 'pc-zap';
  p4Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  p4Parts[7].sampleId = 'sy-acid';
  p4Parts[7].steps = stepsFromMask([1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1]);

  // 006: Jungle 165
  const p5Parts = createDefaultParts();
  p5Parts[0].sampleId = 'bd-808';
  p5Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p5Parts[1].sampleId = 'sd-break';
  p5Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p5Parts[2].sampleId = 'cp-snap';
  p5Parts[2].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p5Parts[3].sampleId = 'ch-808';
  p5Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  p5Parts[4].sampleId = 'oh-ride';
  p5Parts[4].steps = stepsFromMask([1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
  p5Parts[5].sampleId = 'tm-bongo';
  p5Parts[5].steps = stepsFromMask([0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1]);
  p5Parts[6].sampleId = 'pc-fm';
  p5Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  p5Parts[7].sampleId = 'sy-sub';
  p5Parts[7].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);

  // 007: Dub Chord Tech
  const p6Parts = createDefaultParts();
  p6Parts[0].sampleId = 'bd-electribe';
  p6Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  p6Parts[1].sampleId = 'sd-rim';
  p6Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0]);
  p6Parts[2].sampleId = 'cp-electro';
  p6Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p6Parts[3].sampleId = 'ch-shaker';
  p6Parts[3].steps = stepsFromMask([0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0]);
  p6Parts[4].sampleId = 'oh-808';
  p6Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p6Parts[5].sampleId = 'tm-conga';
  p6Parts[5].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0]);
  p6Parts[6].sampleId = 'pc-clave';
  p6Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  p6Parts[7].sampleId = 'sy-dub';
  p6Parts[7].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);

  // 008: 12-Step Polymetric Groove
  const p7Parts = createDefaultParts();
  p7Parts[0].sampleId = 'bd-industrial';
  p7Parts[0].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
  p7Parts[1].sampleId = 'sd-break';
  p7Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p7Parts[2].sampleId = 'cp-snap';
  p7Parts[2].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p7Parts[3].sampleId = 'ch-glitch';
  p7Parts[3].steps = stepsFromMask([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0]);
  p7Parts[4].sampleId = 'oh-ride';
  p7Parts[4].steps = stepsFromMask([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
  p7Parts[5].sampleId = 'tm-bongo';
  p7Parts[5].steps = stepsFromMask([0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  p7Parts[6].sampleId = 'pc-zap';
  p7Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
  p7Parts[7].sampleId = 'sy-dub';
  p7Parts[7].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);

  // 009: TR-606 Acid
  const p8Parts = createDefaultParts();
  p8Parts[0].sampleId = 'bd-606';
  p8Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p8Parts[1].sampleId = 'sd-606';
  p8Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p8Parts[2].sampleId = 'cp-electro';
  p8Parts[2].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p8Parts[3].sampleId = 'ch-606';
  p8Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p8Parts[4].sampleId = 'oh-606';
  p8Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p8Parts[5].sampleId = 'tm-606';
  p8Parts[5].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
  p8Parts[6].sampleId = 'pc-cowbell';
  p8Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  p8Parts[7].sampleId = 'sy-acid';
  p8Parts[7].steps = stepsFromMask([1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0], [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0]);

  // 010: TR-707 Synthpop
  const p9Parts = createDefaultParts();
  p9Parts[0].sampleId = 'bd-707';
  p9Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p9Parts[1].sampleId = 'sd-707';
  p9Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p9Parts[2].sampleId = 'cp-707';
  p9Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
  p9Parts[3].sampleId = 'ch-909';
  p9Parts[3].steps = stepsFromMask([1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1]);
  p9Parts[4].sampleId = 'oh-ride';
  p9Parts[4].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  p9Parts[5].sampleId = 'tm-mid';
  p9Parts[5].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0]);
  p9Parts[6].sampleId = 'pc-agogo';
  p9Parts[6].steps = stepsFromMask([0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p9Parts[7].sampleId = 'sy-arp';
  p9Parts[7].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0]);

  // 011: TR-808 Miami
  const p10Parts = createDefaultParts();
  p10Parts[0].sampleId = 'bd-808';
  p10Parts[0].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p10Parts[1].sampleId = 'sd-analog';
  p10Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p10Parts[2].sampleId = 'cp-electro';
  p10Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0]);
  p10Parts[3].sampleId = 'ch-808';
  p10Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
  p10Parts[4].sampleId = 'oh-808';
  p10Parts[4].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1]);
  p10Parts[5].sampleId = 'tm-low';
  p10Parts[5].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  p10Parts[6].sampleId = 'pc-cowbell';
  p10Parts[6].steps = stepsFromMask([1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p10Parts[7].sampleId = 'sy-sub';
  p10Parts[7].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0]);

  // 012: Hand Drum Jam (Djembe, Cajon, Conga, Bongo, Darbuka, Shaker, Kalimba)
  const p11Parts = createDefaultParts();
  p11Parts[0].sampleId = 'bd-djembe';
  p11Parts[0].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p11Parts[1].sampleId = 'sd-cajon';
  p11Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p11Parts[2].sampleId = 'cp-snap';
  p11Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p11Parts[3].sampleId = 'ch-shaker';
  p11Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  p11Parts[4].sampleId = 'ch-tamb';
  p11Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p11Parts[5].sampleId = 'tm-conga';
  p11Parts[5].steps = stepsFromMask([0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
  p11Parts[6].sampleId = 'tm-darbuka';
  p11Parts[6].steps = stepsFromMask([0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1]);
  p11Parts[7].sampleId = 'pc-kalimba';
  p11Parts[7].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0]);

  const fxHouse = createDefaultEffects();
  fxHouse.delay.time = 0.35;
  fxHouse.delay.mix = 0.2;

  const fxDub = createDefaultEffects();
  fxDub.delay.time = 0.375;
  fxDub.delay.feedback = 0.58;
  fxDub.delay.mix = 0.42;
  fxDub.reverb.decay = 2.4;
  fxDub.reverb.mix = 0.35;

  const fxPoly = createDefaultEffects();
  fxPoly.activeIfx = 'filter';
  fxPoly.masterFilter.type = 'lowpass';
  fxPoly.masterFilter.cutoff = 11500;
  fxPoly.masterFilter.resonance = 2.6;
  fxPoly.chorus.enabled = true;

  const fxHandDrum = createDefaultEffects();
  fxHandDrum.activeIfx = 'reverb';
  fxHandDrum.reverb.enabled = true;
  fxHandDrum.reverb.decay = 1.65;
  fxHandDrum.reverb.mix = 0.32;
  fxHandDrum.delay.mix = 0.12;

  return [
    { id: 'preset-01', name: '001 Magician 1', bpm: 134, swing: 0.08, stepCount: 16, parts: p0Parts, effects: createDefaultEffects() },
    { id: 'preset-02', name: '002 Berlin Minimal', bpm: 128, swing: 0.06, stepCount: 16, parts: p1Parts, effects: createDefaultEffects() },
    { id: 'preset-03', name: '003 Electro 808', bpm: 132, swing: 0.04, stepCount: 16, parts: p2Parts, effects: createDefaultEffects() },
    { id: 'preset-04', name: '004 Detroit 909', bpm: 124, swing: 0.18, stepCount: 16, parts: p3Parts, effects: fxHouse },
    { id: 'preset-05', name: '005 Acid Breaks', bpm: 138, swing: 0.05, stepCount: 16, parts: p4Parts, effects: createDefaultEffects() },
    { id: 'preset-06', name: '006 Jungle 165', bpm: 165, swing: 0.02, stepCount: 16, parts: p5Parts, effects: createDefaultEffects() },
    { id: 'preset-07', name: '007 Dub Chord Tech', bpm: 122, swing: 0.14, stepCount: 16, parts: p6Parts, effects: fxDub },
    { id: 'preset-08', name: '008 12-Step Poly', bpm: 136, swing: 0.12, stepCount: 12, parts: p7Parts, effects: fxPoly },
    { id: 'preset-09', name: '009 TR-606 Acid', bpm: 126, swing: 0.06, stepCount: 16, parts: p8Parts, effects: createDefaultEffects() },
    { id: 'preset-10', name: '010 TR-707 Synthpop', bpm: 118, swing: 0.04, stepCount: 16, parts: p9Parts, effects: fxHouse },
    { id: 'preset-11', name: '011 TR-808 Miami', bpm: 128, swing: 0.08, stepCount: 16, parts: p10Parts, effects: createDefaultEffects() },
    { id: 'preset-12', name: '012 Hand Drum Jam', bpm: 112, swing: 0.16, stepCount: 16, parts: p11Parts, effects: fxHandDrum },
  ];
})();

function generateEuclidean(steps: number, pulses: number, rotation = 0): boolean[] {
  const s = Math.max(1, Math.min(MAX_STEPS, steps));
  const p = Math.max(0, Math.min(s, pulses));
  if (p === 0) return Array(s).fill(false);
  if (p === s) return Array(s).fill(true);

  const pattern: boolean[] = [];
  let bucket = 0;
  for (let i = 0; i < s; i++) {
    bucket += p;
    if (bucket >= s) {
      bucket -= s;
      pattern.push(true);
    } else {
      pattern.push(false);
    }
  }
  const rot = ((rotation % s) + s) % s;
  return pattern.map((_, i) => pattern[(i + rot) % s]);
}

function prob(chance: number): boolean {
  return Math.random() < chance;
}

const STYLE_POOL: Exclude<RandomStyle, 'smart'>[] = [
  'techno',
  'minimal',
  'house',
  'electro',
  'breakbeat',
  'jungle',
  'trap',
  'afro',
  'euclidean',
];

export function generateRandomPartSteps(partIdx: number, stepCount: number): StepCell[] {
  const activeCount = Math.max(1, Math.min(MAX_STEPS, stepCount));
  const steps: StepCell[] = Array.from({ length: MAX_STEPS }, () => ({
    active: false,
    accent: false,
  }));
  const barScale = Math.max(1, activeCount / 16);
  const pulses =
    partIdx === 0
      ? Math.round((3 + Math.floor(Math.random() * 3)) * barScale)
      : partIdx === 3
        ? Math.max(4, Math.floor(activeCount * 0.55))
        : Math.round((2 + Math.floor(Math.random() * 4)) * barScale);
  const euc = generateEuclidean(
    activeCount,
    Math.min(activeCount, pulses),
    Math.floor(Math.random() * activeCount)
  );
  for (let s = 0; s < activeCount; s++) {
    const hit = euc[s] || prob(0.12);
    steps[s] = { active: hit, accent: hit && prob(0.28) };
  }
  return steps;
}

export function generateRandomPattern(
  current: PatternState,
  options: {
    style: RandomStyle;
    randomizeSamples?: boolean;
  }
): PatternState {
  const resolvedStyle: Exclude<RandomStyle, 'smart'> =
    options.style === 'smart'
      ? STYLE_POOL[Math.floor(Math.random() * STYLE_POOL.length)]
      : options.style;

  // Random patterns generate a crisp 16-step groove
  const stepCount = 16;

  const newParts = current.parts.map((part, partIdx) => {
    const steps: StepCell[] = Array.from({ length: MAX_STEPS }, () => ({
      active: false,
      accent: false,
    }));

    if (resolvedStyle === 'euclidean') {
      const pulseRanges: Record<number, [number, number]> = {
        0: [2, 5],
        1: [1, 4],
        2: [1, 3],
        3: [7, 13],
        4: [1, 4],
        5: [2, 6],
        6: [2, 6],
        7: [1, 4],
      };
      const [minP, maxP] = pulseRanges[partIdx] ?? [1, 4];
      const pulses = Math.min(stepCount, minP + Math.floor(Math.random() * (maxP - minP + 1)));
      const rot = partIdx === 0 ? 0 : Math.floor(Math.random() * stepCount);
      const euc = generateEuclidean(stepCount, pulses, rot);
      for (let s = 0; s < stepCount; s++) {
        steps[s] = { active: euc[s], accent: euc[s] && (s % 4 === 0 || prob(0.24)) };
      }
    } else if (resolvedStyle === 'chaos') {
      const densities = [0.3, 0.25, 0.18, 0.55, 0.22, 0.28, 0.32, 0.26];
      const d = densities[partIdx] ?? 0.25;
      for (let s = 0; s < stepCount; s++) {
        const hit = prob(d);
        steps[s] = { active: hit, accent: hit && prob(0.32) };
      }
      if (partIdx === 0 && !steps.slice(0, stepCount).some((x) => x.active)) {
        steps[0] = { active: true, accent: true };
      }
    } else {
      for (let s = 0; s < stepCount; s++) {
        const isQuarter = s % 4 === 0;
        const isBackbeat = s % 8 === 4;
        const isHalfBackbeat = s === 8;
        const isOffbeat8th = s % 4 === 2;
        const isSixteenth = s % 2 === 1;
        let hit = false;
        let accent = false;

        if (partIdx === 0) {
          if (resolvedStyle === 'techno' || resolvedStyle === 'house') {
            hit = isQuarter ? prob(0.95) : prob(resolvedStyle === 'techno' ? 0.14 : 0.08);
          } else if (resolvedStyle === 'minimal') {
            hit = isQuarter ? prob(0.85) : (s === 14 && prob(0.45));
          } else if (resolvedStyle === 'electro') {
            hit = s === 0 || (s === 6 && prob(0.85)) || (s === 10 && prob(0.8)) || (s === 3 && prob(0.45)) || prob(0.1);
          } else if (resolvedStyle === 'trap') {
            hit = s === 0 || (s === 3 && prob(0.6)) || (s === 10 && prob(0.75)) || (s === 14 && prob(0.5)) || prob(0.08);
          } else if (resolvedStyle === 'jungle') {
            hit = s === 0 || (s === 10 && prob(0.9)) || (s === 2 && prob(0.3));
          } else if (resolvedStyle === 'afro') {
            hit = s === 0 || (s === 3 && prob(0.7)) || (s === 6 && prob(0.6)) || (s === 10 && prob(0.8)) || (s === 12 && prob(0.5));
          } else {
            hit = s === 0 || (s === 10 && prob(0.85)) || (s === 3 && prob(0.4)) || (s === 7 && prob(0.35)) || prob(0.1);
          }
          accent = hit && (s === 0 || isQuarter);
        } else if (partIdx === 1) {
          if (resolvedStyle === 'trap') {
            hit = isHalfBackbeat ? prob(0.95) : ((s === 7 || s === 15) && prob(0.35));
          } else if (resolvedStyle === 'jungle') {
            hit = isBackbeat ? prob(0.92) : ((s === 7 || s === 9 || s === 14 || s === 15) && prob(0.55));
          } else if (resolvedStyle === 'minimal') {
            hit = isBackbeat ? prob(0.55) : prob(0.1);
          } else if (resolvedStyle === 'afro') {
            hit = (s === 4 || s === 11 || s === 12) ? prob(0.65) : prob(0.12);
          } else if (resolvedStyle === 'house') {
            hit = isBackbeat ? prob(0.75) : (isSixteenth && prob(0.1));
          } else {
            hit = isBackbeat ? prob(0.9) : ((s === 7 || s === 9 || s === 15) && prob(0.32));
          }
          accent = hit && (isBackbeat || isHalfBackbeat);
        } else if (partIdx === 2) {
          if (resolvedStyle === 'trap') {
            hit = isHalfBackbeat ? prob(0.9) : (s === 15 && prob(0.35));
          } else {
            hit = isBackbeat ? prob(resolvedStyle === 'house' || resolvedStyle === 'techno' ? 0.85 : 0.48) : prob(0.08);
          }
          accent = hit && isBackbeat;
        } else if (partIdx === 3) {
          if (resolvedStyle === 'trap') {
            hit = isSixteenth ? prob(0.75) : prob(0.88);
          } else if (resolvedStyle === 'minimal') {
            hit = isOffbeat8th ? prob(0.85) : prob(0.28);
          } else if (resolvedStyle === 'jungle') {
            hit = prob(0.82);
          } else if (resolvedStyle === 'house') {
            hit = isOffbeat8th ? prob(0.55) : prob(0.52);
          } else {
            hit = isSixteenth ? prob(0.55) : prob(0.68);
          }
          accent = hit && (isOffbeat8th || prob(0.22));
        } else if (partIdx === 4) {
          hit = isOffbeat8th ? prob(resolvedStyle === 'house' || resolvedStyle === 'techno' ? 0.78 : 0.45) : prob(0.07);
          accent = hit && isOffbeat8th;
        } else if (partIdx === 5) {
          hit = resolvedStyle === 'afro' ? prob(0.42) : (!isQuarter && prob(0.22));
          accent = hit && prob(0.32);
        } else if (partIdx === 6) {
          hit = resolvedStyle === 'afro' ? prob(0.45) : prob(0.24);
          accent = hit && prob(0.35);
        } else if (partIdx === 7) {
          hit = (s === 0 && prob(0.4)) || (!isQuarter && prob(0.24));
          accent = hit && prob(0.4);
        }

        steps[s] = { active: hit, accent };
      }
    }

    let sampleId = part.sampleId;
    let pitch = part.pitch;
    let pan = part.pan;
    let decay = part.decay;
    let delaySend = part.delaySend;
    let reverbSend = part.reverbSend;

    if (options.randomizeSamples !== false) {
      const categoryPools: SampleCategory[][] = [
        ['kick'],
        ['snare'],
        ['clap', 'snare'],
        ['closedHat'],
        ['openHat', 'closedHat'],
        ['tom', 'perc'],
        ['perc', 'tom', 'clap'],
        ['synth', 'perc'],
      ];
      const allowedCats = categoryPools[partIdx] ?? ['perc'];
      const matching = BUILTIN_SAMPLES.filter(
        (s) => allowedCats.includes(s.category) && s.id !== part.sampleId
      );
      const fallback = BUILTIN_SAMPLES.filter((s) => allowedCats.includes(s.category));
      const pool = matching.length > 0 ? matching : fallback;
      if (pool.length > 0) {
        sampleId = pool[Math.floor(Math.random() * pool.length)].id;
      }

      // Expressive timbre variety per random pattern
      if (partIdx === 0) {
        pitch = Math.round((Math.random() * 3 - 1.5) * 2) / 2;
        decay = 0.75 + Math.random() * 0.25;
      } else if (partIdx >= 5) {
        pitch = Math.round(Math.random() * 10 - 5);
        pan = Math.round((Math.random() * 0.8 - 0.4) * 20) / 20;
        delaySend = 0.15 + Math.random() * 0.4;
        reverbSend = 0.15 + Math.random() * 0.4;
      } else {
        pitch = Math.round(Math.random() * 6 - 3);
        decay = 0.55 + Math.random() * 0.42;
      }
    }

    return {
      ...part,
      sampleId,
      pitch,
      pan,
      decay,
      delaySend,
      reverbSend,
      steps,
    };
  });

  const bpmHint =
    resolvedStyle === 'jungle'
      ? 162 + Math.floor(Math.random() * 10)
      : resolvedStyle === 'trap'
        ? 138 + Math.floor(Math.random() * 10)
        : resolvedStyle === 'house'
          ? 122 + Math.floor(Math.random() * 6)
          : current.bpm;

  return {
    ...current,
    bpm: options.style === 'smart' ? current.bpm : bpmHint,
    name: `RND ${resolvedStyle.toUpperCase()} · 16ST`,
    stepCount,
    parts: newParts,
  };
}
