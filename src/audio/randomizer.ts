import { BUILTIN_SAMPLES } from './sampleBank';
import { DrumPart, EffectsState, PatternState, RandomStyle, StepCell } from './types';

export const MAX_STEPS = 64;
const VALID_SAMPLE_IDS = new Set(BUILTIN_SAMPLES.map((s) => s.id));

function emptySteps(): StepCell[] {
  return Array.from({ length: MAX_STEPS }, () => ({ active: false, accent: false }));
}

function stepsFromMask(
  mask: number[],
  accentMask: number[] = [],
  probMask: number[] = []
): StepCell[] {
  const len = Math.min(MAX_STEPS, mask.length);
  return Array.from({ length: MAX_STEPS }, (_, idx) => {
    const srcIdx = idx < len ? idx : -1;
    const prob = srcIdx >= 0 && typeof probMask[srcIdx] === 'number' ? probMask[srcIdx] : 1;
    return {
      active: srcIdx >= 0 && mask[srcIdx] === 1,
      accent: srcIdx >= 0 && accentMask[srcIdx] === 1,
      ...(prob < 0.999 ? { probability: prob } : {}),
    };
  });
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

const VALID_IFX = new Set(['delay', 'reverb', 'filter', 'chorus']);

export function normalizePatternSteps(p: PatternState): PatternState {
  const stepCount = Math.round(clampNum(p?.stepCount, 1, MAX_STEPS, 16));
  const bpm = Math.round(clampNum(p?.bpm, 60, 200, 124));
  const swing = clampNum(p?.swing, 0, 0.55, 0);
  const humanize = clampNum(p?.humanize, 0, 1, 0);

  const defFx = createDefaultEffects();
  const rawFx = p?.effects;
  const rawIfx = rawFx?.activeIfx as string | undefined;
  const activeIfx =
    rawIfx && VALID_IFX.has(rawIfx) ? rawFx.activeIfx : rawIfx === 'bitcrush' ? 'filter' : defFx.activeIfx;

  const cleanEffects: EffectsState = {
    activeIfx,
    delay: {
      enabled: Boolean(rawFx?.delay?.enabled),
      time: clampNum(rawFx?.delay?.time, 0.02, 1.4, defFx.delay.time),
      feedback: clampNum(rawFx?.delay?.feedback, 0, 0.84, defFx.delay.feedback),
      mix: clampNum(rawFx?.delay?.mix, 0, 1, defFx.delay.mix),
    },
    reverb: {
      enabled: Boolean(rawFx?.reverb?.enabled),
      decay: clampNum(rawFx?.reverb?.decay, 0.3, 3.8, defFx.reverb.decay),
      mix: clampNum(rawFx?.reverb?.mix, 0, 1, defFx.reverb.mix),
    },
    chorus: {
      enabled: Boolean(rawFx?.chorus?.enabled),
      rate: clampNum(rawFx?.chorus?.rate, 0.2, 6, defFx.chorus.rate),
      depth: clampNum(rawFx?.chorus?.depth, 0, 1, defFx.chorus.depth),
      mix: clampNum(rawFx?.chorus?.mix, 0, 1, defFx.chorus.mix),
    },
    masterFilter: {
      type: rawFx?.masterFilter?.type === 'highpass' ? 'highpass' : 'lowpass',
      cutoff: clampNum(rawFx?.masterFilter?.cutoff, 80, 18000, defFx.masterFilter.cutoff),
      resonance: clampNum(rawFx?.masterFilter?.resonance, 0.5, 14, defFx.masterFilter.resonance),
    },
    masterVolume: clampNum(rawFx?.masterVolume, 0, 1.1, defFx.masterVolume),
  };

  const defaults = createDefaultParts();
  const rawParts = Array.isArray(p?.parts) && p.parts.length === defaults.length ? p.parts : defaults;

  const cleanParts: DrumPart[] = rawParts.map((part, idx) => {
    const defPart = defaults[idx];
    const legacyFilter = (part?.filter ?? defPart.filter) as {
      type?: string;
      cutoff: number;
      resonance: number;
      egInt: number;
    };
    const rawCut =
      'type' in legacyFilter && legacyFilter.type === 'highpass' && legacyFilter.cutoff < 3000
        ? 16500
        : legacyFilter.cutoff;
    const cleanFilter = {
      cutoff: clampNum(rawCut, 60, 18000, defPart.filter.cutoff),
      resonance: clampNum(legacyFilter.resonance, 0.5, 14, defPart.filter.resonance),
      egInt: clampNum(legacyFilter.egInt, -1, 1, defPart.filter.egInt),
    };

    const rawSteps = Array.isArray(part?.steps) ? part.steps : [];
    const paddedSteps: StepCell[] = Array.from({ length: MAX_STEPS }, (_, sIdx) => {
      const cell = rawSteps[sIdx];
      if (!cell || typeof cell !== 'object') return { active: false, accent: false };
      const prob =
        typeof cell.probability === 'number' && Number.isFinite(cell.probability) && cell.probability < 0.999
          ? Math.max(0.05, Math.min(1, cell.probability))
          : undefined;
      return {
        active: Boolean(cell.active),
        accent: Boolean(cell.accent),
        ...(prob !== undefined ? { probability: prob } : {}),
      };
    });

    const sampleIdValid =
      typeof part?.sampleId === 'string' &&
      (VALID_SAMPLE_IDS.has(part.sampleId) || part.sampleId.startsWith('custom-'));

    const sampleStart = clampNum(part?.sampleStart, 0, 0.95, 0);
    const sampleEnd = clampNum(part?.sampleEnd, Math.min(1, sampleStart + 0.04), 1, 1);

    const { mfxSend: _legacyMfx, ...restPart } = (part ?? defPart) as DrumPart & { mfxSend?: boolean };
    void _legacyMfx;

    return {
      ...restPart,
      id: idx,
      name: typeof part?.name === 'string' && part.name ? part.name : defPart.name,
      shortLabel: typeof part?.shortLabel === 'string' && part.shortLabel ? part.shortLabel : defPart.shortLabel,
      sampleId: sampleIdValid ? part.sampleId : defPart.sampleId,
      level: clampNum(part?.level, 0, 1.2, defPart.level),
      pan: clampNum(part?.pan, -1, 1, defPart.pan),
      pitch: clampNum(part?.pitch, -12, 12, defPart.pitch),
      attack: clampNum(part?.attack, 0, 1, defPart.attack),
      decay: clampNum(part?.decay, 0.05, 1, defPart.decay),
      drive: clampNum(part?.drive, 0, 1, defPart.drive),
      reverbSend: clampNum(part?.reverbSend, 0, 1, defPart.reverbSend),
      delaySend: clampNum(part?.delaySend, 0, 1, defPart.delaySend),
      chorusSend: clampNum(part?.chorusSend, 0, 1, defPart.chorusSend),
      ifxOn: Boolean(part?.ifxOn),
      filter: cleanFilter,
      modulation: {
        speed: clampNum(part?.modulation?.speed, 0.2, 20, defPart.modulation.speed),
        depth: clampNum(part?.modulation?.depth, 0, 1, defPart.modulation.depth),
        dest: part?.modulation?.dest === 'pitch' ? 'pitch' : 'cutoff',
      },
      mute: Boolean(part?.mute),
      solo: Boolean(part?.solo),
      sampleStart,
      sampleEnd,
      steps: paddedSteps,
    };
  });

  return {
    id: typeof p?.id === 'string' && p.id ? p.id : 'init',
    name: typeof p?.name === 'string' && p.name ? p.name : 'init pattern',
    bpm,
    swing,
    humanize,
    stepCount,
    parts: cleanParts,
    effects: cleanEffects,
  };
}

export function duplicatePatternLength(p: PatternState): PatternState {
  const normalized = normalizePatternSteps(p);
  const cur = Math.max(1, Math.min(MAX_STEPS, normalized.stepCount || 16));
  if (cur >= MAX_STEPS) return normalized;
  const nextCount = Math.min(MAX_STEPS, cur * 2);

  const hasContentBeyondCur = normalized.parts.some((part) =>
    part.steps.slice(cur).some((cell) => cell.active)
  );
  if (hasContentBeyondCur) {
    return {
      ...normalized,
      stepCount: nextCount,
    };
  }

  return {
    ...normalized,
    stepCount: nextCount,
    parts: normalized.parts.map((part) => {
      const nextSteps: StepCell[] = Array.from({ length: MAX_STEPS }, (_, idx) => {
        if (idx < cur) {
          const cell = part.steps[idx];
          return cell ? { ...cell } : { active: false, accent: false };
        }
        if (idx < nextCount) {
          const src = part.steps[idx % cur];
          return src ? { ...src } : { active: false, accent: false };
        }
        return { active: false, accent: false };
      });
      return { ...part, steps: nextSteps };
    }),
  };
}

export function halvePatternLength(p: PatternState): PatternState {
  const normalized = normalizePatternSteps(p);
  const cur = Math.max(1, Math.min(MAX_STEPS, normalized.stepCount || 16));
  if (cur <= 1) return normalized;
  const nextCount = Math.max(1, Math.floor(cur / 2));
  return {
    ...normalized,
    stepCount: nextCount,
  };
}

export function updatePatternStepCount(p: PatternState, nextCount: number): PatternState {
  const clamped = Math.max(1, Math.min(MAX_STEPS, Math.round(nextCount)));
  const normalized = normalizePatternSteps(p);
  if (clamped === normalized.stepCount) {
    return normalized;
  }
  return {
    ...normalized,
    stepCount: clamped,
  };
}

function createDefaultEffects(): EffectsState {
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

function createZeroEffects(): EffectsState {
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

function createDefaultParts(): DrumPart[] {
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
      ifxOn: false,
      filter: { cutoff: 14000, resonance: 1.0, egInt: 0 },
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
      ifxOn: true,
      filter: { cutoff: 15500, resonance: 1.2, egInt: 0 },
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
      ifxOn: true,
      filter: { cutoff: 15500, resonance: 1.0, egInt: 0 },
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
      ifxOn: true,
      filter: { cutoff: 17000, resonance: 1.4, egInt: 0 },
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
      ifxOn: true,
      filter: { cutoff: 17000, resonance: 1.2, egInt: 0 },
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
      ifxOn: true,
      filter: { cutoff: 9500, resonance: 1.5, egInt: 0.15 },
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
      ifxOn: true,
      filter: { cutoff: 14500, resonance: 1.6, egInt: 0.2 },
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
      ifxOn: true,
      filter: { cutoff: 2400, resonance: 3.4, egInt: 0.35 },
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
    ifxOn: false,
    filter: {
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

  // 013: Deep House 122 (warm swung groove + chorus chord)
  const p12Parts = createDefaultParts();
  p12Parts[0].sampleId = 'bd-909';
  p12Parts[0].filter.cutoff = 7200;
  p12Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p12Parts[1].sampleId = 'sd-rim';
  p12Parts[1].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0]);
  p12Parts[2].sampleId = 'cp-909';
  p12Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p12Parts[3].sampleId = 'ch-shaker';
  p12Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], [1, 0.75, 1, 0.5, 1, 0.75, 1, 0.5, 1, 0.75, 1, 0.5, 1, 0.75, 1, 0.75]);
  p12Parts[4].sampleId = 'oh-808';
  p12Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p12Parts[5].sampleId = 'tm-conga';
  p12Parts[5].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0]);
  p12Parts[6].sampleId = 'pc-wood';
  p12Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  p12Parts[7].sampleId = 'sy-dub';
  p12Parts[7].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

  // 014: UK Garage 2-Step (32-step syncopation)
  const p13Parts = createDefaultParts();
  p13Parts[0].sampleId = 'bd-707';
  p13Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  p13Parts[1].sampleId = 'sd-rim';
  p13Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0]);
  p13Parts[2].sampleId = 'cp-snap';
  p13Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0]);
  p13Parts[3].sampleId = 'ch-909';
  p13Parts[3].steps = stepsFromMask([1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1]);
  p13Parts[4].sampleId = 'oh-606';
  p13Parts[4].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p13Parts[7].sampleId = 'sy-sub';
  p13Parts[7].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0]);

  // 015: Trap 808 Halftime (32-step with rolling hats & probabilities)
  const p14Parts = createDefaultParts();
  p14Parts[0].sampleId = 'bd-808';
  p14Parts[0].decay = 1.0;
  p14Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p14Parts[1].sampleId = 'sd-analog';
  p14Parts[1].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p14Parts[2].sampleId = 'cp-electro';
  p14Parts[2].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p14Parts[3].sampleId = 'ch-808';
  p14Parts[3].steps = stepsFromMask([1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [1, 1, 1, 1, 1, 0.5, 0.75, 0.5, 1, 1, 1, 1, 1, 0.75, 0.5, 1, 1, 1, 1, 1, 1, 1, 0.75, 0.5, 1, 0.5, 0.75, 0.5, 1, 1, 0.75, 0.5]);
  p14Parts[4].sampleId = 'oh-808';
  p14Parts[4].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  p14Parts[6].sampleId = 'pc-zap';
  p14Parts[6].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], [], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5]);

  // 016: Afrobeat 6/8 (24-step polyrhythm)
  const p15Parts = createDefaultParts();
  p15Parts[0].sampleId = 'bd-djembe';
  p15Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  p15Parts[1].sampleId = 'sd-cajon';
  p15Parts[1].steps = stepsFromMask([0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0]);
  p15Parts[3].sampleId = 'ch-shaker';
  p15Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]);
  p15Parts[5].sampleId = 'tm-conga';
  p15Parts[5].steps = stepsFromMask([0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1]);
  p15Parts[6].sampleId = 'pc-agogo';
  p15Parts[6].steps = stepsFromMask([1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
  p15Parts[7].sampleId = 'pc-kalimba';
  p15Parts[7].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);

  // 017: Chiptune Arcade (8-bit synth groove)
  const p16Parts = createDefaultParts();
  p16Parts[0].sampleId = 'bd-chip';
  p16Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  p16Parts[1].sampleId = 'sd-606';
  p16Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0]);
  p16Parts[2].sampleId = 'cp-wood';
  p16Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p16Parts[3].sampleId = 'ch-glitch';
  p16Parts[3].steps = stepsFromMask([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  p16Parts[5].sampleId = 'tm-chip';
  p16Parts[5].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1]);
  p16Parts[6].sampleId = 'pc-robot';
  p16Parts[6].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
  p16Parts[7].sampleId = 'sy-arp';
  p16Parts[7].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);

  // 018: Industrial EBM (dark warehouse)
  const p17Parts = createDefaultParts();
  p17Parts[0].sampleId = 'bd-industrial';
  p17Parts[0].drive = 0.28;
  p17Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  p17Parts[1].sampleId = 'sd-break';
  p17Parts[1].drive = 0.2;
  p17Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  p17Parts[2].sampleId = 'cp-noise';
  p17Parts[2].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
  p17Parts[3].sampleId = 'ch-909';
  p17Parts[3].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  p17Parts[6].sampleId = 'pc-fm';
  p17Parts[6].steps = stepsFromMask([1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  p17Parts[7].sampleId = 'sy-hoover';
  p17Parts[7].steps = stepsFromMask([0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0]);

  // 019: Lo-Fi Boom Bap (dusty 88 BPM pocket)
  const p18Parts = createDefaultParts();
  p18Parts[0].sampleId = 'bd-electribe';
  p18Parts[0].filter.cutoff = 4200;
  p18Parts[0].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  p18Parts[1].sampleId = 'sd-vinyl';
  p18Parts[1].steps = stepsFromMask([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5]);
  p18Parts[3].sampleId = 'ch-shaker';
  p18Parts[3].filter.cutoff = 6800;
  p18Parts[3].steps = stepsFromMask([1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [1, 1, 0.75, 1, 1, 1, 0.75, 1, 1, 1, 0.75, 0.5, 1, 1, 0.75, 1]);
  p18Parts[4].sampleId = 'oh-606';
  p18Parts[4].filter.cutoff = 5400;
  p18Parts[4].steps = stepsFromMask([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], [], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1]);
  p18Parts[7].sampleId = 'sy-dub';
  p18Parts[7].filter.cutoff = 1600;
  p18Parts[7].steps = stepsFromMask([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

  // 020: Odd-Meter 7/8 IDM (14-step generative groove)
  const p19Parts = createDefaultParts();
  p19Parts[0].sampleId = 'bd-606';
  p19Parts[0].steps = stepsFromMask([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0]);
  p19Parts[1].sampleId = 'sd-707';
  p19Parts[1].steps = stepsFromMask([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]);
  p19Parts[3].sampleId = 'ch-glitch';
  p19Parts[3].steps = stepsFromMask([1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1], [], [1, 0.75, 1, 1, 0.5, 1, 1, 0.75, 1, 1, 0.5, 1, 1, 0.75]);
  p19Parts[5].sampleId = 'tm-darbuka';
  p19Parts[5].steps = stepsFromMask([0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1]);
  p19Parts[6].sampleId = 'pc-fm';
  p19Parts[6].steps = stepsFromMask([1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0], [], [1, 1, 1, 0.75, 1, 1, 1, 1, 1, 1, 0.5, 1, 1, 1]);
  p19Parts[7].sampleId = 'sy-acid';
  p19Parts[7].steps = stepsFromMask([1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0]);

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

  const fxDeep = createDefaultEffects();
  fxDeep.activeIfx = 'chorus';
  fxDeep.chorus.enabled = true;
  fxDeep.chorus.mix = 0.34;
  fxDeep.reverb.mix = 0.28;

  const fxTrap = createDefaultEffects();
  fxTrap.activeIfx = 'reverb';
  fxTrap.reverb.decay = 1.9;
  fxTrap.reverb.mix = 0.24;
  fxTrap.delay.mix = 0.14;

  const fxLofi = createDefaultEffects();
  fxLofi.activeIfx = 'filter';
  fxLofi.masterFilter.cutoff = 7200;
  fxLofi.masterFilter.resonance = 1.4;
  fxLofi.reverb.mix = 0.18;

  const fxPhonk = createDefaultEffects();
  fxPhonk.activeIfx = 'filter';
  fxPhonk.masterFilter.cutoff = 9200;
  fxPhonk.masterFilter.resonance = 1.8;
  fxPhonk.delay.time = 0.24;
  fxPhonk.delay.mix = 0.16;
  fxPhonk.reverb.mix = 0.22;

  const fxMelodic = createDefaultEffects();
  fxMelodic.activeIfx = 'delay';
  fxMelodic.delay.time = 0.36;
  fxMelodic.delay.feedback = 0.48;
  fxMelodic.delay.mix = 0.34;
  fxMelodic.reverb.decay = 2.6;
  fxMelodic.reverb.mix = 0.38;

  const buildPreset = (
    id: string,
    name: string,
    bpm: number,
    swing: number,
    stepCount: number,
    effects: EffectsState,
    humanize: number,
    config: Array<{
      partIdx: number;
      sampleId: string;
      mask: number[];
      acc?: number[];
      prob?: number[];
      pitch?: number;
      drive?: number;
      cutoff?: number;
      decay?: number;
      delaySend?: number;
      reverbSend?: number;
    }>
  ): PatternState => {
    const parts = createDefaultParts();
    for (const c of config) {
      const p = parts[c.partIdx];
      if (!p) continue;
      p.sampleId = c.sampleId;
      p.steps = stepsFromMask(c.mask, c.acc ?? [], c.prob ?? []);
      if (c.pitch !== undefined) p.pitch = c.pitch;
      if (c.drive !== undefined) p.drive = c.drive;
      if (c.cutoff !== undefined) p.filter.cutoff = c.cutoff;
      if (c.decay !== undefined) p.decay = c.decay;
      if (c.delaySend !== undefined) p.delaySend = c.delaySend;
      if (c.reverbSend !== undefined) p.reverbSend = c.reverbSend;
    }
    return { id, name, bpm, swing, humanize, stepCount, parts, effects };
  };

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
    { id: 'preset-13', name: '013 Deep House 122', bpm: 122, swing: 0.22, humanize: 0.12, stepCount: 16, parts: p12Parts, effects: fxDeep },
    { id: 'preset-14', name: '014 UK Garage 2Step', bpm: 130, swing: 0.26, humanize: 0.16, stepCount: 32, parts: p13Parts, effects: fxHouse },
    { id: 'preset-15', name: '015 Trap 808 Halftime', bpm: 140, swing: 0.04, humanize: 0.08, stepCount: 32, parts: p14Parts, effects: fxTrap },
    { id: 'preset-16', name: '016 Afrobeat 6/8', bpm: 116, swing: 0.14, humanize: 0.2, stepCount: 24, parts: p15Parts, effects: fxHandDrum },
    { id: 'preset-17', name: '017 Chiptune Arcade', bpm: 146, swing: 0.02, stepCount: 16, parts: p16Parts, effects: createDefaultEffects() },
    { id: 'preset-18', name: '018 Industrial EBM', bpm: 135, swing: 0.03, stepCount: 16, parts: p17Parts, effects: fxDub },
    { id: 'preset-19', name: '019 Lo-Fi Boom Bap', bpm: 88, swing: 0.36, humanize: 0.28, stepCount: 16, parts: p18Parts, effects: fxLofi },
    { id: 'preset-20', name: '020 Odd-Meter 7/8 IDM', bpm: 129, swing: 0.05, humanize: 0.1, stepCount: 14, parts: p19Parts, effects: fxPoly },

    // --- 30 CONTEMPORARY FACTORY PRESETS (021-050 -> 50 PRESETS TOTAL) ---
    buildPreset('preset-21', '021 Drift Phonk 130', 130, 0.04, 16, fxPhonk, 0.06, [
      { partIdx: 0, sampleId: 'bd-phonk', mask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], acc: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], drive: 0.24 },
      { partIdx: 1, sampleId: 'sd-phonk', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], acc: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-phonk', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-phonk', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], prob: [1, 0.75, 1, 0.5, 1, 0.75, 1, 1, 1, 0.5, 1, 0.75, 1, 1, 1, 0.5] },
      { partIdx: 6, sampleId: 'pc-phonk', mask: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0], acc: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0], pitch: -2, delaySend: 0.28 },
      { partIdx: 7, sampleId: 'sy-phonk', mask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0], cutoff: 2600 },
    ]),
    buildPreset('preset-22', '022 UK Drill 808', 142, 0.04, 32, fxTrap, 0.08, [
      { partIdx: 0, sampleId: 'bd-drill', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], acc: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], decay: 0.96 },
      { partIdx: 1, sampleId: 'sd-drill', mask: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], acc: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-drill', mask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1], prob: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.75, 0.5, 1, 0.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.75, 0.5, 0.75] },
      { partIdx: 4, sampleId: 'oh-trap', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 6, sampleId: 'pc-rimdrill', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 7, sampleId: 'sy-808glide', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], cutoff: 3400, delaySend: 0.14 },
    ]),
    buildPreset('preset-23', '023 Amapiano Log Bounce', 113, 0.18, 32, fxHandDrum, 0.14, [
      { partIdx: 0, sampleId: 'bd-afro', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0] },
      { partIdx: 1, sampleId: 'sd-amapiano', mask: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] },
      { partIdx: 3, sampleId: 'ch-amapiano', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], acc: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0] },
      { partIdx: 4, sampleId: 'oh-amapiano', mask: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-logdrum', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0], acc: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], cutoff: 2800 },
      { partIdx: 6, sampleId: 'tm-loghi', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], pitch: 4 },
      { partIdx: 7, sampleId: 'sy-amapiano', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], cutoff: 1900 },
    ]),
    buildPreset('preset-24', '024 Ibiza Tech House', 126, 0.16, 16, fxHouse, 0.08, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], acc: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-techhouse', mask: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-techhouse', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], acc: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-techhouse', mask: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1] },
      { partIdx: 4, sampleId: 'oh-techhouse', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], acc: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-logdrum', mask: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1], pitch: -2, cutoff: 1800 },
      { partIdx: 6, sampleId: 'pc-shaker8', mask: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1] },
      { partIdx: 7, sampleId: 'sy-techstab', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], delaySend: 0.36, reverbSend: 0.28 },
    ]),
    buildPreset('preset-25', '025 Hard Techno 148', 148, 0.02, 16, fxDub, 0.04, [
      { partIdx: 0, sampleId: 'bd-hardtech', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], acc: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], drive: 0.3 },
      { partIdx: 1, sampleId: 'sd-909', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], drive: 0.2 },
      { partIdx: 2, sampleId: 'cp-noise', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-909', mask: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1] },
      { partIdx: 4, sampleId: 'oh-ride', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], acc: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-metal', mask: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], delaySend: 0.4 },
      { partIdx: 7, sampleId: 'sy-hoover', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], cutoff: 4200 },
    ]),
    buildPreset('preset-26', '026 Neurofunk DnB 174', 174, 0.02, 16, fxHouse, 0.06, [
      { partIdx: 0, sampleId: 'bd-dnb', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], acc: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-dnb', mask: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0], acc: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-dnb', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], acc: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
      { partIdx: 4, sampleId: 'oh-dnb', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-subdrop', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 7, sampleId: 'sy-reese', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1], cutoff: 3800 },
    ]),
    buildPreset('preset-27', '027 Hyperpop Glitch', 158, 0.02, 16, fxPoly, 0.05, [
      { partIdx: 0, sampleId: 'bd-hyper', mask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], drive: 0.25 },
      { partIdx: 1, sampleId: 'sd-hyper', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], acc: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-hyper', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-hyper', mask: [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1] },
      { partIdx: 4, sampleId: 'oh-hyper', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0] },
      { partIdx: 6, sampleId: 'pc-glass', mask: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], pitch: 5 },
      { partIdx: 7, sampleId: 'sy-hyper', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], cutoff: 9500 },
    ]),
    buildPreset('preset-28', '028 Jersey Club 140', 140, 0.04, 16, fxHouse, 0.06, [
      { partIdx: 0, sampleId: 'bd-jersey', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], acc: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0] },
      { partIdx: 1, sampleId: 'sd-707', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-jersey', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] },
      { partIdx: 3, sampleId: 'ch-trap', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-808hi', mask: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0] },
      { partIdx: 6, sampleId: 'pc-bed', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], delaySend: 0.24 },
      { partIdx: 7, sampleId: 'sy-sub', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0] },
    ]),
    buildPreset('preset-29', '029 Urbano DemBow 96', 96, 0.06, 16, fxHandDrum, 0.1, [
      { partIdx: 0, sampleId: 'bd-afro', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], acc: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-reggaeton', mask: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0], acc: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] },
      { partIdx: 2, sampleId: 'cp-707', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0] },
      { partIdx: 3, sampleId: 'ch-shaker', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 5, sampleId: 'tm-timbale', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1] },
      { partIdx: 6, sampleId: 'pc-guiro', mask: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1] },
      { partIdx: 7, sampleId: 'sy-amapiano', mask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], cutoff: 1400 },
    ]),
    buildPreset('preset-30', '030 Melodic Techno 124', 124, 0.04, 32, fxMelodic, 0.06, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-rim', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-reverb', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], reverbSend: 0.6 },
      { partIdx: 3, sampleId: 'ch-techhouse', mask: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1] },
      { partIdx: 4, sampleId: 'oh-techhouse', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-glass', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], delaySend: 0.52 },
      { partIdx: 7, sampleId: 'sy-melodic', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0], delaySend: 0.56, reverbSend: 0.45, cutoff: 4800 },
    ]),
    buildPreset('preset-31', '031 Afro House 122', 122, 0.14, 16, fxHandDrum, 0.16, [
      { partIdx: 0, sampleId: 'bd-afro', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-reverb', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-amapiano', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 4, sampleId: 'oh-amapiano', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-tabla', mask: [0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-agogo', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0] },
      { partIdx: 7, sampleId: 'sy-dub', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], cutoff: 2200 },
    ]),
    buildPreset('preset-32', '032 Future Garage 132', 132, 0.28, 32, fxMelodic, 0.18, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-rim', mask: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-shaker', mask: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0] },
      { partIdx: 5, sampleId: 'tm-subdrop', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 6, sampleId: 'pc-glass', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], reverbSend: 0.55 },
      { partIdx: 7, sampleId: 'sy-melodic', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], cutoff: 2100 },
    ]),
    buildPreset('preset-33', '033 Rage Trap 145', 145, 0.02, 16, fxTrap, 0.05, [
      { partIdx: 0, sampleId: 'bd-hyper', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], drive: 0.28 },
      { partIdx: 1, sampleId: 'sd-trap', mask: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-trap', mask: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1] },
      { partIdx: 3, sampleId: 'ch-trap', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 6, sampleId: 'pc-triangle', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0] },
      { partIdx: 7, sampleId: 'sy-hyper', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], cutoff: 6400 },
    ]),
    buildPreset('preset-34', '034 Breakcore 180', 180, 0.01, 16, fxDub, 0.04, [
      { partIdx: 0, sampleId: 'bd-dnb', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0], drive: 0.25 },
      { partIdx: 1, sampleId: 'sd-dnb', mask: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1], prob: [1, 1, 0.5, 1, 1, 1, 1, 0.75, 1, 1, 0.75, 1, 1, 0.5, 0.75, 0.5] },
      { partIdx: 3, sampleId: 'ch-dnb', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 4, sampleId: 'oh-crash', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 6, sampleId: 'pc-robot', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0] },
      { partIdx: 7, sampleId: 'sy-reese', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
    ]),
    buildPreset('preset-35', '035 Retrowave 116', 116, 0.02, 16, fxMelodic, 0.04, [
      { partIdx: 0, sampleId: 'bd-707', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-707', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], reverbSend: 0.48 },
      { partIdx: 2, sampleId: 'cp-reverb', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-909', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-synth', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1] },
      { partIdx: 7, sampleId: 'sy-arp', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], cutoff: 5200 },
    ]),
    buildPreset('preset-36', '036 Acid Techno 140', 140, 0.03, 16, fxDub, 0.03, [
      { partIdx: 0, sampleId: 'bd-909', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], drive: 0.2 },
      { partIdx: 1, sampleId: 'sd-909', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] },
      { partIdx: 3, sampleId: 'ch-909', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 4, sampleId: 'oh-909', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-metal', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0] },
      { partIdx: 7, sampleId: 'sy-acid', mask: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1], cutoff: 4400 },
    ]),
    buildPreset('preset-37', '037 Deep Dubstep 140', 140, 0.04, 32, fxDub, 0.06, [
      { partIdx: 0, sampleId: 'bd-drill', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-dnb', mask: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0], reverbSend: 0.45 },
      { partIdx: 3, sampleId: 'ch-shaker', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-subdrop', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 6, sampleId: 'pc-fm', mask: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], delaySend: 0.5 },
      { partIdx: 7, sampleId: 'sy-reese', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    ]),
    buildPreset('preset-38', '038 Bass House 128', 128, 0.1, 16, fxHouse, 0.06, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-techhouse', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-techhouse', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1] },
      { partIdx: 4, sampleId: 'oh-techhouse', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-zap', mask: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1] },
      { partIdx: 7, sampleId: 'sy-hoover', mask: [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1], cutoff: 3400 },
    ]),
    buildPreset('preset-39', '039 Baile Funk 130', 130, 0.05, 16, fxHouse, 0.08, [
      { partIdx: 0, sampleId: 'bd-jersey', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-reggaeton', mask: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-jersey', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 5, sampleId: 'tm-timbale', mask: [0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-agogo', mask: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0] },
      { partIdx: 7, sampleId: 'sy-808glide', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], cutoff: 1800 },
    ]),
    buildPreset('preset-40', '040 Organic Deep 120', 120, 0.2, 16, fxHandDrum, 0.18, [
      { partIdx: 0, sampleId: 'bd-djembe', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-cajon', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-amapiano', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 5, sampleId: 'tm-tabla', mask: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-kalimba', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], delaySend: 0.45 },
      { partIdx: 7, sampleId: 'sy-melodic', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], cutoff: 1600 },
    ]),
    buildPreset('preset-41', '041 Microhouse 125', 125, 0.16, 16, fxDeep, 0.12, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], cutoff: 5800 },
      { partIdx: 1, sampleId: 'sd-amapiano', mask: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-glitch', mask: [0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0], prob: [1, 0.75, 1, 1, 1, 0.75, 1, 0.5, 1, 0.75, 1, 1, 1, 0.75, 1, 1] },
      { partIdx: 4, sampleId: 'oh-606', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-wood', mask: [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], delaySend: 0.35 },
      { partIdx: 7, sampleId: 'sy-techstab', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], cutoff: 1900 },
    ]),
    buildPreset('preset-42', '042 Electro Bass 132', 132, 0.03, 16, createDefaultEffects(), 0.04, [
      { partIdx: 0, sampleId: 'bd-808', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0] },
      { partIdx: 1, sampleId: 'sd-analog', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-electro', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-808', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 6, sampleId: 'pc-zap', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0] },
      { partIdx: 7, sampleId: 'sy-sub', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0] },
    ]),
    buildPreset('preset-43', '043 Lo-Fi Chillhop 84', 84, 0.38, 16, fxLofi, 0.3, [
      { partIdx: 0, sampleId: 'bd-afro', mask: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], cutoff: 3400 },
      { partIdx: 1, sampleId: 'sd-vinyl', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], prob: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5] },
      { partIdx: 3, sampleId: 'ch-amapiano', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-kalimba', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0], reverbSend: 0.45 },
      { partIdx: 7, sampleId: 'sy-dub', mask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], cutoff: 1400 },
    ]),
    buildPreset('preset-44', '044 Latin Tech 127', 127, 0.14, 16, fxHouse, 0.1, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-techhouse', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-techhouse', mask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
      { partIdx: 4, sampleId: 'oh-techhouse', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 5, sampleId: 'tm-timbale', mask: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0] },
      { partIdx: 6, sampleId: 'pc-guiro', mask: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1] },
      { partIdx: 7, sampleId: 'sy-techstab', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
    ]),
    buildPreset('preset-45', '045 Glitch IDM 136', 136, 0.04, 16, fxPoly, 0.14, [
      { partIdx: 0, sampleId: 'bd-chip', mask: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0] },
      { partIdx: 1, sampleId: 'sd-hyper', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1], prob: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1, 1, 1, 1, 1, 0.75] },
      { partIdx: 3, sampleId: 'ch-hyper', mask: [1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1], prob: [1, 0.75, 1, 1, 0.5, 1, 1, 0.75, 1, 1, 0.5, 1, 1, 0.75, 1, 0.5] },
      { partIdx: 5, sampleId: 'tm-chip', mask: [0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0] },
      { partIdx: 6, sampleId: 'pc-glass', mask: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0] },
      { partIdx: 7, sampleId: 'sy-acid', mask: [1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0] },
    ]),
    buildPreset('preset-46', '046 Liquid DnB 172', 172, 0.02, 16, fxMelodic, 0.08, [
      { partIdx: 0, sampleId: 'bd-dnb', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-707', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-shaker', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 4, sampleId: 'oh-dnb', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 7, sampleId: 'sy-melodic', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], reverbSend: 0.52 },
    ]),
    buildPreset('preset-47', '047 Dark Trap 138', 138, 0.03, 32, fxTrap, 0.06, [
      { partIdx: 0, sampleId: 'bd-808', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0], decay: 0.98 },
      { partIdx: 1, sampleId: 'sd-trap', mask: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-trap', mask: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1] },
      { partIdx: 3, sampleId: 'ch-trap', mask: [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0] },
      { partIdx: 6, sampleId: 'pc-triangle', mask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 7, sampleId: 'sy-phonk', mask: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], cutoff: 1750 },
    ]),
    buildPreset('preset-48', '048 Modern House 124', 124, 0.16, 16, fxHouse, 0.08, [
      { partIdx: 0, sampleId: 'bd-909', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-909', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      { partIdx: 3, sampleId: 'ch-909', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 4, sampleId: 'oh-909', mask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
      { partIdx: 6, sampleId: 'pc-shaker8', mask: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1] },
      { partIdx: 7, sampleId: 'sy-techstab', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], reverbSend: 0.35 },
    ]),
    buildPreset('preset-49', '049 Industrial Tech 144', 144, 0.02, 16, fxDub, 0.04, [
      { partIdx: 0, sampleId: 'bd-hardtech', mask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1], drive: 0.32 },
      { partIdx: 1, sampleId: 'sd-break', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], drive: 0.22 },
      { partIdx: 3, sampleId: 'ch-glitch', mask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { partIdx: 6, sampleId: 'pc-metal', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
      { partIdx: 7, sampleId: 'sy-noise', mask: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
    ]),
    buildPreset('preset-50', '050 Modern Club 130', 130, 0.2, 32, fxHouse, 0.12, [
      { partIdx: 0, sampleId: 'bd-house', mask: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0] },
      { partIdx: 1, sampleId: 'sd-techhouse', mask: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0] },
      { partIdx: 2, sampleId: 'cp-jersey', mask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0] },
      { partIdx: 3, sampleId: 'ch-techhouse', mask: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1] },
      { partIdx: 5, sampleId: 'tm-logdrum', mask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0] },
      { partIdx: 7, sampleId: 'sy-amapiano', mask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0] },
    ]),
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

type ConcreteRandomStyle = Exclude<RandomStyle, 'smart'>;

interface StyleProfile {
  label: string;
  stepCount: number;
  bpmRange: [number, number];
  swingRange: [number, number];
  humanizeRange: [number, number];
  pitchRange?: [number, number];
  driveRange?: [number, number];
  samplePools: [string[], string[], string[], string[], string[], string[], string[], string[]];
}

const STYLE_POOL: ConcreteRandomStyle[] = [
  'techno',
  'minimal',
  'electro',
  'house',
  'deephouse',
  'techhouse',
  'melodic',
  'hardtechno',
  'garage',
  'breakbeat',
  'jungle',
  'dnb',
  'dub',
  'poly',
  'acid606',
  'synthpop',
  'miami',
  'afro',
  'afro68',
  'amapiano',
  'trap',
  'drill',
  'phonk',
  'jersey',
  'reggaeton',
  'hyperpop',
  'chiptune',
  'industrial',
  'lofi',
  'oddmeter',
  'euclidean',
];

const STYLE_PROFILES: Record<ConcreteRandomStyle, StyleProfile> = {
  techno: {
    label: 'TECHNO 4X4',
    stepCount: 16,
    bpmRange: [130, 138],
    swingRange: [0.02, 0.1],
    humanizeRange: [0, 0.06],
    samplePools: [
      ['bd-909', 'bd-electribe', 'bd-industrial', 'bd-707', 'bd-hardtech', 'bd-house'],
      ['sd-909', 'sd-rim', 'sd-707', 'sd-break', 'sd-techhouse'],
      ['cp-909', 'cp-noise', 'cp-electro', 'cp-707', 'cp-techhouse'],
      ['ch-909', 'ch-glitch', 'ch-tamb', 'ch-808', 'ch-techhouse'],
      ['oh-909', 'oh-ride', 'oh-crash', 'oh-808', 'oh-techhouse'],
      ['tm-low', 'tm-mid', 'tm-606', 'tm-conga', 'tm-synth'],
      ['pc-fm', 'pc-zap', 'pc-clave', 'pc-cowbell', 'pc-metal'],
      ['sy-acid', 'sy-hoover', 'sy-dub', 'sy-noise', 'sy-melodic', 'sy-techstab'],
    ],
  },
  minimal: {
    label: 'MINIMAL',
    stepCount: 16,
    bpmRange: [124, 131],
    swingRange: [0.03, 0.12],
    humanizeRange: [0.02, 0.1],
    samplePools: [
      ['bd-electribe', 'bd-606', 'bd-909', 'bd-808', 'bd-house'],
      ['sd-rim', 'sd-606', 'sd-analog', 'sd-707', 'sd-amapiano'],
      ['cp-snap', 'cp-electro', 'cp-707', 'cp-wood', 'cp-techhouse'],
      ['ch-glitch', 'ch-606', 'ch-shaker', 'ch-808', 'ch-techhouse'],
      ['oh-606', 'oh-808', 'oh-ride', 'oh-techhouse'],
      ['tm-606', 'tm-bongo', 'tm-mid', 'tm-low', 'tm-loghi'],
      ['pc-clave', 'pc-wood', 'pc-fm', 'pc-robot', 'pc-rimdrill'],
      ['sy-dub', 'sy-acid', 'sy-sub', 'sy-techstab'],
    ],
  },
  electro: {
    label: 'ELECTRO 808',
    stepCount: 16,
    bpmRange: [126, 136],
    swingRange: [0.01, 0.08],
    humanizeRange: [0, 0.05],
    samplePools: [
      ['bd-808', 'bd-606', 'bd-electribe', 'bd-707', 'bd-drill'],
      ['sd-analog', 'sd-606', 'sd-rim', 'sd-909', 'sd-drill'],
      ['cp-electro', 'cp-707', 'cp-snap', 'cp-909', 'cp-jersey'],
      ['ch-808', 'ch-606', 'ch-glitch', 'ch-909', 'ch-trap'],
      ['oh-808', 'oh-crash', 'oh-606', 'oh-trap'],
      ['tm-low', 'tm-606', 'tm-mid', 'tm-chip', 'tm-808hi'],
      ['pc-cowbell', 'pc-zap', 'pc-fm', 'pc-robot', 'pc-phonk'],
      ['sy-sub', 'sy-acid', 'sy-arp', 'sy-hoover', 'sy-808glide'],
    ],
  },
  house: {
    label: 'DETROIT 909',
    stepCount: 16,
    bpmRange: [122, 128],
    swingRange: [0.12, 0.24],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-909', 'bd-707', 'bd-electribe', 'bd-808', 'bd-house'],
      ['sd-909', 'sd-rim', 'sd-707', 'sd-analog', 'sd-techhouse'],
      ['cp-909', 'cp-707', 'cp-electro', 'cp-snap', 'cp-techhouse', 'cp-reverb'],
      ['ch-909', 'ch-shaker', 'ch-tamb', 'ch-808', 'ch-techhouse'],
      ['oh-909', 'oh-808', 'oh-ride', 'oh-techhouse'],
      ['tm-conga', 'tm-mid', 'tm-bongo', 'tm-low', 'tm-logdrum'],
      ['pc-clave', 'pc-agogo', 'pc-wood', 'pc-cowbell', 'pc-shaker8'],
      ['sy-dub', 'sy-sub', 'sy-hoover', 'sy-acid', 'sy-techstab'],
    ],
  },
  deephouse: {
    label: 'DEEP HOUSE',
    stepCount: 16,
    bpmRange: [118, 124],
    swingRange: [0.18, 0.3],
    humanizeRange: [0.08, 0.18],
    samplePools: [
      ['bd-909', 'bd-808', 'bd-electribe', 'bd-707', 'bd-afro', 'bd-house'],
      ['sd-rim', 'sd-analog', 'sd-vinyl', 'sd-707', 'sd-amapiano'],
      ['cp-909', 'cp-snap', 'cp-707', 'cp-electro', 'cp-reverb'],
      ['ch-shaker', 'ch-tamb', 'ch-606', 'ch-808', 'ch-amapiano'],
      ['oh-808', 'oh-606', 'oh-909', 'oh-amapiano'],
      ['tm-conga', 'tm-bongo', 'tm-low', 'tm-mid', 'tm-tabla', 'tm-logdrum'],
      ['pc-wood', 'pc-clave', 'pc-kalimba', 'pc-agogo', 'pc-shaker8'],
      ['sy-dub', 'sy-sub', 'sy-acid', 'sy-melodic', 'sy-techstab'],
    ],
  },
  techhouse: {
    label: 'TECH HOUSE',
    stepCount: 16,
    bpmRange: [124, 130],
    swingRange: [0.1, 0.22],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-house', 'bd-909', 'bd-electribe', 'bd-afro'],
      ['sd-techhouse', 'sd-rim', 'sd-909', 'sd-amapiano'],
      ['cp-techhouse', 'cp-909', 'cp-707', 'cp-jersey'],
      ['ch-techhouse', 'ch-909', 'ch-shaker', 'ch-amapiano'],
      ['oh-techhouse', 'oh-909', 'oh-808'],
      ['tm-logdrum', 'tm-loghi', 'tm-conga', 'tm-timbale', 'tm-low'],
      ['pc-shaker8', 'pc-guiro', 'pc-clave', 'pc-wood'],
      ['sy-techstab', 'sy-amapiano', 'sy-sub', 'sy-dub'],
    ],
  },
  melodic: {
    label: 'MELODIC TECH',
    stepCount: 32,
    bpmRange: [120, 127],
    swingRange: [0.02, 0.1],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-house', 'bd-909', 'bd-electribe', 'bd-afro'],
      ['sd-rim', 'sd-amapiano', 'sd-707', 'sd-techhouse'],
      ['cp-reverb', 'cp-909', 'cp-snap', 'cp-techhouse'],
      ['ch-techhouse', 'ch-shaker', 'ch-909', 'ch-amapiano'],
      ['oh-techhouse', 'oh-ride', 'oh-amapiano'],
      ['tm-synth', 'tm-tabla', 'tm-conga', 'tm-logdrum'],
      ['pc-glass', 'pc-kalimba', 'pc-shaker8', 'pc-triangle'],
      ['sy-melodic', 'sy-dub', 'sy-techstab', 'sy-arp'],
    ],
  },
  hardtechno: {
    label: 'HARD TECHNO',
    stepCount: 16,
    bpmRange: [142, 154],
    swingRange: [0, 0.05],
    humanizeRange: [0, 0.05],
    driveRange: [0.16, 0.44],
    samplePools: [
      ['bd-hardtech', 'bd-industrial', 'bd-909', 'bd-hyper'],
      ['sd-909', 'sd-break', 'sd-dnb', 'sd-hyper'],
      ['cp-noise', 'cp-909', 'cp-hyper'],
      ['ch-909', 'ch-dnb', 'ch-glitch', 'ch-hyper'],
      ['oh-ride', 'oh-crash', 'oh-909', 'oh-dnb'],
      ['tm-low', 'tm-subdrop', 'tm-synth'],
      ['pc-metal', 'pc-fm', 'pc-zap', 'pc-robot'],
      ['sy-hoover', 'sy-noise', 'sy-reese', 'sy-acid'],
    ],
  },
  garage: {
    label: 'UK GARAGE',
    stepCount: 32,
    bpmRange: [128, 134],
    swingRange: [0.22, 0.34],
    humanizeRange: [0.1, 0.2],
    samplePools: [
      ['bd-707', 'bd-electribe', 'bd-909', 'bd-606', 'bd-house'],
      ['sd-rim', 'sd-vinyl', 'sd-707', 'sd-909', 'sd-drill'],
      ['cp-snap', 'cp-707', 'cp-909', 'cp-electro', 'cp-jersey'],
      ['ch-909', 'ch-606', 'ch-shaker', 'ch-tamb', 'ch-techhouse'],
      ['oh-606', 'oh-808', 'oh-909', 'oh-techhouse'],
      ['tm-bongo', 'tm-conga', 'tm-mid', 'tm-low', 'tm-subdrop'],
      ['pc-clave', 'pc-wood', 'pc-fm', 'pc-zap', 'pc-glass'],
      ['sy-sub', 'sy-dub', 'sy-arp', 'sy-melodic', 'sy-techstab'],
    ],
  },
  breakbeat: {
    label: 'ACID BREAKS',
    stepCount: 16,
    bpmRange: [132, 142],
    swingRange: [0.04, 0.14],
    humanizeRange: [0.05, 0.14],
    samplePools: [
      ['bd-909', 'bd-electribe', 'bd-industrial', 'bd-606', 'bd-dnb'],
      ['sd-break', 'sd-909', 'sd-vinyl', 'sd-707', 'sd-dnb'],
      ['cp-noise', 'cp-909', 'cp-electro', 'cp-trap'],
      ['ch-909', 'ch-606', 'ch-tamb', 'ch-shaker', 'ch-dnb'],
      ['oh-crash', 'oh-ride', 'oh-909', 'oh-606', 'oh-dnb'],
      ['tm-low', 'tm-mid', 'tm-conga', 'tm-subdrop'],
      ['pc-zap', 'pc-fm', 'pc-cowbell', 'pc-clave', 'pc-metal'],
      ['sy-acid', 'sy-hoover', 'sy-noise', 'sy-sub', 'sy-reese'],
    ],
  },
  jungle: {
    label: 'JUNGLE 165',
    stepCount: 16,
    bpmRange: [162, 172],
    swingRange: [0.01, 0.06],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-808', 'bd-electribe', 'bd-909', 'bd-industrial', 'bd-dnb'],
      ['sd-break', 'sd-vinyl', 'sd-909', 'sd-rim', 'sd-dnb'],
      ['cp-snap', 'cp-noise', 'cp-707', 'cp-reverb'],
      ['ch-808', 'ch-909', 'ch-tamb', 'ch-606', 'ch-dnb'],
      ['oh-ride', 'oh-crash', 'oh-808', 'oh-909', 'oh-dnb'],
      ['tm-bongo', 'tm-low', 'tm-conga', 'tm-subdrop'],
      ['pc-fm', 'pc-zap', 'pc-agogo', 'pc-cowbell', 'pc-triangle'],
      ['sy-sub', 'sy-hoover', 'sy-dub', 'sy-noise', 'sy-reese'],
    ],
  },
  dnb: {
    label: 'DRUM & BASS 174',
    stepCount: 16,
    bpmRange: [170, 176],
    swingRange: [0, 0.04],
    humanizeRange: [0.02, 0.08],
    samplePools: [
      ['bd-dnb', 'bd-electribe', 'bd-909', 'bd-808'],
      ['sd-dnb', 'sd-break', 'sd-707', 'sd-trap'],
      ['cp-reverb', 'cp-noise', 'cp-snap'],
      ['ch-dnb', 'ch-shaker', 'ch-trap', 'ch-909'],
      ['oh-dnb', 'oh-ride', 'oh-crash', 'oh-trap'],
      ['tm-subdrop', 'tm-low', 'tm-mid'],
      ['pc-fm', 'pc-glass', 'pc-metal', 'pc-zap'],
      ['sy-reese', 'sy-sub', 'sy-melodic', 'sy-hoover'],
    ],
  },
  dub: {
    label: 'DUB TECH',
    stepCount: 16,
    bpmRange: [118, 125],
    swingRange: [0.1, 0.2],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-electribe', 'bd-808', 'bd-909', 'bd-djembe', 'bd-afro'],
      ['sd-rim', 'sd-analog', 'sd-cajon', 'sd-707', 'sd-amapiano'],
      ['cp-electro', 'cp-snap', 'cp-707', 'cp-reverb'],
      ['ch-shaker', 'ch-808', 'ch-606', 'ch-glitch', 'ch-amapiano'],
      ['oh-808', 'oh-606', 'oh-ride', 'oh-amapiano'],
      ['tm-conga', 'tm-low', 'tm-darbuka', 'tm-tabla'],
      ['pc-clave', 'pc-kalimba', 'pc-wood', 'pc-fm', 'pc-glass'],
      ['sy-dub', 'sy-sub', 'sy-noise', 'sy-melodic'],
    ],
  },
  poly: {
    label: '12-STEP POLY',
    stepCount: 12,
    bpmRange: [128, 138],
    swingRange: [0.06, 0.16],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-industrial', 'bd-electribe', 'bd-606', 'bd-909', 'bd-hardtech'],
      ['sd-break', 'sd-rim', 'sd-606', 'sd-707', 'sd-hyper'],
      ['cp-snap', 'cp-wood', 'cp-electro', 'cp-hyper'],
      ['ch-glitch', 'ch-606', 'ch-shaker', 'ch-808', 'ch-hyper'],
      ['oh-ride', 'oh-606', 'oh-808', 'oh-hyper'],
      ['tm-bongo', 'tm-darbuka', 'tm-606', 'tm-mid', 'tm-loghi'],
      ['pc-zap', 'pc-fm', 'pc-robot', 'pc-clave', 'pc-glass'],
      ['sy-dub', 'sy-acid', 'sy-arp', 'sy-melodic'],
    ],
  },
  acid606: {
    label: 'TR-606 ACID',
    stepCount: 16,
    bpmRange: [124, 134],
    swingRange: [0.03, 0.1],
    humanizeRange: [0, 0.06],
    samplePools: [
      ['bd-606', 'bd-electribe', 'bd-808', 'bd-909'],
      ['sd-606', 'sd-analog', 'sd-rim'],
      ['cp-electro', 'cp-707', 'cp-909'],
      ['ch-606', 'ch-808', 'ch-909'],
      ['oh-606', 'oh-808', 'oh-909'],
      ['tm-606', 'tm-low', 'tm-mid'],
      ['pc-cowbell', 'pc-zap', 'pc-clave'],
      ['sy-acid', 'sy-sub', 'sy-hoover'],
    ],
  },
  synthpop: {
    label: '707 SYNTHPOP',
    stepCount: 16,
    bpmRange: [114, 124],
    swingRange: [0.02, 0.08],
    humanizeRange: [0.02, 0.08],
    samplePools: [
      ['bd-707', 'bd-909', 'bd-606', 'bd-electribe'],
      ['sd-707', 'sd-909', 'sd-analog', 'sd-rim'],
      ['cp-707', 'cp-909', 'cp-electro', 'cp-snap', 'cp-reverb'],
      ['ch-909', 'ch-tamb', 'ch-606', 'ch-808'],
      ['oh-ride', 'oh-909', 'oh-crash'],
      ['tm-mid', 'tm-low', 'tm-606', 'tm-synth'],
      ['pc-agogo', 'pc-cowbell', 'pc-clave'],
      ['sy-arp', 'sy-hoover', 'sy-sub', 'sy-melodic'],
    ],
  },
  miami: {
    label: 'TR-808 MIAMI',
    stepCount: 16,
    bpmRange: [124, 132],
    swingRange: [0.04, 0.12],
    humanizeRange: [0.02, 0.08],
    samplePools: [
      ['bd-808', 'bd-electribe', 'bd-909', 'bd-jersey'],
      ['sd-analog', 'sd-909', 'sd-707', 'sd-rim'],
      ['cp-electro', 'cp-909', 'cp-snap', 'cp-jersey'],
      ['ch-808', 'ch-909', 'ch-shaker', 'ch-tamb'],
      ['oh-808', 'oh-909', 'oh-crash'],
      ['tm-low', 'tm-mid', 'tm-606', 'tm-808hi'],
      ['pc-cowbell', 'pc-clave', 'pc-zap', 'pc-agogo'],
      ['sy-sub', 'sy-acid', 'sy-hoover'],
    ],
  },
  afro: {
    label: 'AFRO HAND DRUM',
    stepCount: 16,
    bpmRange: [108, 122],
    swingRange: [0.1, 0.2],
    humanizeRange: [0.12, 0.24],
    samplePools: [
      ['bd-djembe', 'bd-afro', 'bd-808', 'bd-606'],
      ['sd-cajon', 'sd-amapiano', 'sd-rim', 'sd-vinyl'],
      ['cp-snap', 'cp-wood', 'cp-707', 'cp-reverb'],
      ['ch-shaker', 'ch-amapiano', 'ch-tamb', 'ch-606'],
      ['oh-amapiano', 'oh-808', 'oh-ride', 'oh-606'],
      ['tm-conga', 'tm-bongo', 'tm-darbuka', 'tm-tabla', 'tm-logdrum'],
      ['pc-agogo', 'pc-kalimba', 'pc-clave', 'pc-wood', 'pc-guiro'],
      ['pc-kalimba', 'sy-dub', 'sy-amapiano', 'sy-melodic'],
    ],
  },
  afro68: {
    label: 'AFROBEAT 6/8',
    stepCount: 24,
    bpmRange: [110, 122],
    swingRange: [0.08, 0.18],
    humanizeRange: [0.14, 0.26],
    samplePools: [
      ['bd-djembe', 'bd-afro', 'bd-808', 'bd-707'],
      ['sd-cajon', 'sd-amapiano', 'sd-rim', 'sd-break'],
      ['cp-snap', 'cp-wood', 'cp-707'],
      ['ch-shaker', 'ch-amapiano', 'ch-tamb', 'ch-606'],
      ['oh-ride', 'oh-amapiano', 'oh-808', 'oh-606'],
      ['tm-conga', 'tm-bongo', 'tm-darbuka', 'tm-tabla'],
      ['pc-agogo', 'pc-kalimba', 'pc-clave', 'pc-wood', 'pc-guiro'],
      ['pc-kalimba', 'sy-dub', 'sy-amapiano', 'sy-sub'],
    ],
  },
  amapiano: {
    label: 'AMAPIANO LOG',
    stepCount: 32,
    bpmRange: [110, 116],
    swingRange: [0.14, 0.24],
    humanizeRange: [0.1, 0.2],
    samplePools: [
      ['bd-afro', 'bd-house', 'bd-djembe', 'bd-808'],
      ['sd-amapiano', 'sd-rim', 'sd-cajon', 'sd-techhouse'],
      ['cp-snap', 'cp-reverb', 'cp-wood'],
      ['ch-amapiano', 'ch-shaker', 'ch-tamb'],
      ['oh-amapiano', 'oh-808', 'oh-techhouse'],
      ['tm-logdrum', 'tm-loghi', 'tm-conga', 'tm-tabla'],
      ['pc-kalimba', 'pc-shaker8', 'pc-guiro', 'pc-agogo'],
      ['sy-amapiano', 'sy-dub', 'sy-melodic'],
    ],
  },
  trap: {
    label: 'TRAP 808',
    stepCount: 32,
    bpmRange: [134, 150],
    swingRange: [0.02, 0.08],
    humanizeRange: [0.04, 0.14],
    samplePools: [
      ['bd-808', 'bd-drill', 'bd-phonk', 'bd-electribe', 'bd-hyper'],
      ['sd-trap', 'sd-drill', 'sd-analog', 'sd-rim', 'sd-909'],
      ['cp-trap', 'cp-electro', 'cp-snap', 'cp-909', 'cp-phonk'],
      ['ch-trap', 'ch-drill', 'ch-808', 'ch-909', 'ch-glitch'],
      ['oh-trap', 'oh-808', 'oh-909', 'oh-crash'],
      ['tm-808hi', 'tm-low', 'tm-subdrop', 'tm-606'],
      ['pc-triangle', 'pc-rimdrill', 'pc-zap', 'pc-fm', 'pc-phonk'],
      ['sy-808glide', 'sy-sub', 'sy-phonk', 'sy-dub', 'sy-hyper'],
    ],
  },
  drill: {
    label: 'UK / NY DRILL',
    stepCount: 32,
    bpmRange: [138, 146],
    swingRange: [0.02, 0.08],
    humanizeRange: [0.04, 0.12],
    samplePools: [
      ['bd-drill', 'bd-808', 'bd-phonk'],
      ['sd-drill', 'sd-trap', 'sd-rim', 'sd-707'],
      ['cp-trap', 'cp-snap', 'cp-phonk'],
      ['ch-drill', 'ch-trap', 'ch-808'],
      ['oh-trap', 'oh-808', 'oh-606'],
      ['tm-subdrop', 'tm-808hi', 'tm-low'],
      ['pc-rimdrill', 'pc-triangle', 'pc-fm', 'pc-clave'],
      ['sy-808glide', 'sy-reese', 'sy-sub', 'sy-phonk'],
    ],
  },
  phonk: {
    label: 'DRIFT PHONK',
    stepCount: 16,
    bpmRange: [122, 138],
    swingRange: [0.02, 0.08],
    humanizeRange: [0.04, 0.12],
    driveRange: [0.16, 0.34],
    samplePools: [
      ['bd-phonk', 'bd-808', 'bd-drill', 'bd-industrial'],
      ['sd-phonk', 'sd-trap', 'sd-break', 'sd-vinyl'],
      ['cp-phonk', 'cp-trap', 'cp-noise'],
      ['ch-phonk', 'ch-trap', 'ch-808'],
      ['oh-trap', 'oh-808', 'oh-crash'],
      ['tm-808hi', 'tm-subdrop', 'tm-low'],
      ['pc-phonk', 'pc-cowbell', 'pc-rimdrill'],
      ['sy-phonk', 'sy-808glide', 'sy-reese', 'sy-sub'],
    ],
  },
  jersey: {
    label: 'JERSEY CLUB',
    stepCount: 16,
    bpmRange: [136, 144],
    swingRange: [0.02, 0.08],
    humanizeRange: [0.02, 0.1],
    samplePools: [
      ['bd-jersey', 'bd-808', 'bd-house', 'bd-electribe'],
      ['sd-707', 'sd-trap', 'sd-rim', 'sd-techhouse'],
      ['cp-jersey', 'cp-trap', 'cp-snap'],
      ['ch-trap', 'ch-techhouse', 'ch-808'],
      ['oh-trap', 'oh-808', 'oh-techhouse'],
      ['tm-808hi', 'tm-mid', 'tm-loghi'],
      ['pc-bed', 'pc-triangle', 'pc-zap'],
      ['sy-sub', 'sy-808glide', 'sy-hyper'],
    ],
  },
  reggaeton: {
    label: 'URBANO DEMBOW',
    stepCount: 16,
    bpmRange: [90, 102],
    swingRange: [0.03, 0.1],
    humanizeRange: [0.06, 0.14],
    samplePools: [
      ['bd-afro', 'bd-house', 'bd-808', 'bd-djembe'],
      ['sd-reggaeton', 'sd-amapiano', 'sd-rim', 'sd-cajon'],
      ['cp-707', 'cp-techhouse', 'cp-snap'],
      ['ch-shaker', 'ch-amapiano', 'ch-techhouse'],
      ['oh-amapiano', 'oh-808', 'oh-606'],
      ['tm-timbale', 'tm-conga', 'tm-logdrum'],
      ['pc-guiro', 'pc-agogo', 'pc-clave', 'pc-shaker8'],
      ['sy-amapiano', 'sy-sub', 'sy-dub'],
    ],
  },
  hyperpop: {
    label: 'HYPERPOP GLITCH',
    stepCount: 16,
    bpmRange: [148, 168],
    swingRange: [0, 0.05],
    humanizeRange: [0.02, 0.1],
    driveRange: [0.14, 0.36],
    samplePools: [
      ['bd-hyper', 'bd-chip', 'bd-hardtech', 'bd-dnb'],
      ['sd-hyper', 'sd-dnb', 'sd-trap', 'sd-606'],
      ['cp-hyper', 'cp-trap', 'cp-wood'],
      ['ch-hyper', 'ch-glitch', 'ch-dnb', 'ch-trap'],
      ['oh-hyper', 'oh-dnb', 'oh-crash'],
      ['tm-chip', 'tm-synth', 'tm-subdrop'],
      ['pc-glass', 'pc-robot', 'pc-zap', 'pc-bed'],
      ['sy-hyper', 'sy-arp', 'sy-reese', 'sy-acid'],
    ],
  },
  chiptune: {
    label: 'CHIPTUNE 8-BIT',
    stepCount: 16,
    bpmRange: [138, 154],
    swingRange: [0, 0.04],
    humanizeRange: [0, 0.04],
    samplePools: [
      ['bd-chip', 'bd-606', 'bd-electribe', 'bd-hyper'],
      ['sd-606', 'sd-rim', 'sd-vinyl', 'sd-hyper'],
      ['cp-wood', 'cp-snap', 'cp-electro', 'cp-hyper'],
      ['ch-glitch', 'ch-606', 'ch-808', 'ch-hyper'],
      ['oh-606', 'oh-crash', 'oh-808', 'oh-hyper'],
      ['tm-chip', 'tm-606', 'tm-bongo'],
      ['pc-robot', 'pc-zap', 'pc-wood', 'pc-fm', 'pc-glass'],
      ['sy-arp', 'sy-acid', 'sy-noise', 'sy-hyper'],
    ],
  },
  industrial: {
    label: 'INDUSTRIAL EBM',
    stepCount: 16,
    bpmRange: [128, 140],
    swingRange: [0.01, 0.06],
    humanizeRange: [0, 0.06],
    driveRange: [0.12, 0.42],
    samplePools: [
      ['bd-industrial', 'bd-hardtech', 'bd-909', 'bd-electribe'],
      ['sd-break', 'sd-909', 'sd-707', 'sd-vinyl', 'sd-dnb'],
      ['cp-noise', 'cp-electro', 'cp-909', 'cp-hyper'],
      ['ch-909', 'ch-glitch', 'ch-tamb', 'ch-dnb'],
      ['oh-crash', 'oh-ride', 'oh-909', 'oh-dnb'],
      ['tm-low', 'tm-mid', 'tm-chip', 'tm-subdrop'],
      ['pc-metal', 'pc-fm', 'pc-zap', 'pc-robot', 'pc-cowbell'],
      ['sy-hoover', 'sy-noise', 'sy-acid', 'sy-reese'],
    ],
  },
  lofi: {
    label: 'LO-FI BOOM BAP',
    stepCount: 16,
    bpmRange: [82, 94],
    swingRange: [0.28, 0.42],
    humanizeRange: [0.2, 0.34],
    samplePools: [
      ['bd-electribe', 'bd-808', 'bd-djembe', 'bd-606', 'bd-afro'],
      ['sd-vinyl', 'sd-break', 'sd-cajon', 'sd-analog', 'sd-phonk'],
      ['cp-snap', 'cp-wood', 'cp-707', 'cp-phonk'],
      ['ch-shaker', 'ch-606', 'ch-808', 'ch-tamb', 'ch-amapiano'],
      ['oh-606', 'oh-808', 'oh-ride', 'oh-amapiano'],
      ['tm-conga', 'tm-low', 'tm-bongo', 'tm-tabla'],
      ['pc-kalimba', 'pc-wood', 'pc-clave', 'pc-shaker8'],
      ['sy-dub', 'sy-sub', 'sy-noise', 'sy-melodic'],
    ],
  },
  oddmeter: {
    label: 'ODD-METER 7/8',
    stepCount: 14,
    bpmRange: [122, 136],
    swingRange: [0.02, 0.1],
    humanizeRange: [0.06, 0.16],
    samplePools: [
      ['bd-606', 'bd-electribe', 'bd-industrial', 'bd-djembe', 'bd-dnb'],
      ['sd-707', 'sd-rim', 'sd-break', 'sd-vinyl', 'sd-hyper'],
      ['cp-snap', 'cp-wood', 'cp-electro', 'cp-hyper'],
      ['ch-glitch', 'ch-606', 'ch-shaker', 'ch-808', 'ch-hyper'],
      ['oh-ride', 'oh-606', 'oh-808', 'oh-hyper'],
      ['tm-darbuka', 'tm-bongo', 'tm-606', 'tm-chip', 'tm-tabla'],
      ['pc-fm', 'pc-robot', 'pc-zap', 'pc-kalimba', 'pc-glass'],
      ['sy-acid', 'sy-arp', 'sy-dub', 'sy-melodic'],
    ],
  },
  euclidean: {
    label: 'EUCLIDEAN',
    stepCount: 16,
    bpmRange: [120, 134],
    swingRange: [0.04, 0.16],
    humanizeRange: [0.04, 0.14],
    samplePools: [
      ['bd-909', 'bd-808', 'bd-606', 'bd-djembe', 'bd-electribe', 'bd-afro'],
      ['sd-909', 'sd-rim', 'sd-cajon', 'sd-606', 'sd-707', 'sd-amapiano'],
      ['cp-909', 'cp-snap', 'cp-wood', 'cp-electro', 'cp-techhouse'],
      ['ch-808', 'ch-606', 'ch-shaker', 'ch-glitch', 'ch-tamb', 'ch-amapiano'],
      ['oh-808', 'oh-606', 'oh-ride', 'oh-909', 'oh-amapiano'],
      ['tm-conga', 'tm-bongo', 'tm-darbuka', 'tm-606', 'tm-mid', 'tm-logdrum', 'tm-tabla'],
      ['pc-agogo', 'pc-kalimba', 'pc-clave', 'pc-fm', 'pc-wood', 'pc-glass'],
      ['sy-dub', 'sy-acid', 'sy-arp', 'sy-sub', 'sy-melodic'],
    ],
  },
  chaos: {
    label: 'IDM CHAOS',
    stepCount: 16,
    bpmRange: [126, 148],
    swingRange: [0, 0.16],
    humanizeRange: [0.08, 0.24],
    samplePools: [
      ['bd-industrial', 'bd-chip', 'bd-electribe', 'bd-606', 'bd-808', 'bd-hyper'],
      ['sd-break', 'sd-vinyl', 'sd-rim', 'sd-707', 'sd-cajon', 'sd-hyper'],
      ['cp-noise', 'cp-snap', 'cp-wood', 'cp-electro', 'cp-hyper'],
      ['ch-glitch', 'ch-606', 'ch-909', 'ch-shaker', 'ch-hyper'],
      ['oh-crash', 'oh-ride', 'oh-606', 'oh-808', 'oh-hyper'],
      ['tm-chip', 'tm-darbuka', 'tm-606', 'tm-bongo', 'tm-low', 'tm-subdrop'],
      ['pc-robot', 'pc-zap', 'pc-fm', 'pc-kalimba', 'pc-cowbell', 'pc-glass'],
      ['sy-acid', 'sy-arp', 'sy-noise', 'sy-hoover', 'sy-dub', 'sy-reese'],
    ],
  },
};

// Per-(style, partIdx) anti-repetition history so successive clicks cycle all style samples first
const recentSampleBag = new Map<string, string[]>();
let lastSmartStyle: ConcreteRandomStyle | null = null;

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickNonRepeatingSample(
  style: ConcreteRandomStyle,
  partIdx: number,
  currentSampleId: string,
  pool: string[]
): string {
  const validPool = pool.filter((id) => VALID_SAMPLE_IDS.has(id));
  if (validPool.length === 0) return currentSampleId;
  if (validPool.length === 1) return validPool[0];

  const key = `${style}:${partIdx}`;
  const used = recentSampleBag.get(key) ?? [];
  let candidates = validPool.filter((id) => !used.includes(id) && id !== currentSampleId);

  if (candidates.length === 0) {
    // Full round completed without repeating: start fresh round while still avoiding immediate repeat
    recentSampleBag.set(key, []);
    candidates = validPool.filter((id) => id !== currentSampleId);
  }

  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? validPool[0];
  recentSampleBag.set(key, [...(recentSampleBag.get(key) ?? []), chosen]);
  return chosen;
}

export function generateRandomPattern(
  current: PatternState,
  options: {
    style: RandomStyle;
  }
): PatternState {
  let resolvedStyle: ConcreteRandomStyle;
  if (options.style === 'smart') {
    const pool = STYLE_POOL.filter((s) => s !== lastSmartStyle);
    resolvedStyle = pool[Math.floor(Math.random() * pool.length)] ?? 'techno';
    lastSmartStyle = resolvedStyle;
  } else {
    resolvedStyle = options.style;
  }

  const profile = STYLE_PROFILES[resolvedStyle];
  const stepCount = profile.stepCount;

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
    } else if (resolvedStyle === 'chaos' || resolvedStyle === 'oddmeter') {
      const isOdd = resolvedStyle === 'oddmeter';
      const densities = isOdd
        ? [0.34, 0.24, 0.16, 0.65, 0.2, 0.32, 0.28, 0.3]
        : [0.3, 0.25, 0.18, 0.55, 0.22, 0.28, 0.32, 0.26];
      const d = densities[partIdx] ?? 0.25;
      for (let s = 0; s < stepCount; s++) {
        const hit =
          isOdd && partIdx === 0 && s === 0
            ? true
            : isOdd && partIdx === 1 && (s === 4 || s === 10)
              ? prob(0.7)
              : prob(d);
        const stepProb = hit && prob(0.25) ? (prob(0.5) ? 0.75 : 0.5) : undefined;
        steps[s] = {
          active: hit,
          accent: hit && (s === 0 || prob(0.28)),
          ...(stepProb ? { probability: stepProb } : {}),
        };
      }
      if (partIdx === 0 && !steps.slice(0, stepCount).some((x) => x.active)) {
        steps[0] = { active: true, accent: true };
      }
    } else {
      for (let s = 0; s < stepCount; s++) {
        const barPos = s % 16;
        const isQuarter = barPos % 4 === 0;
        const isBackbeat = barPos % 8 === 4;
        const isHalfBackbeat = barPos === 8;
        const isOffbeat8th = barPos % 4 === 2;
        const isSixteenth = s % 2 === 1;
        let hit = false;
        let accent = false;
        let stepProb: number | undefined;

        if (partIdx === 0) {
          if (
            resolvedStyle === 'techno' ||
            resolvedStyle === 'house' ||
            resolvedStyle === 'deephouse' ||
            resolvedStyle === 'techhouse' ||
            resolvedStyle === 'melodic' ||
            resolvedStyle === 'hardtechno' ||
            resolvedStyle === 'acid606' ||
            resolvedStyle === 'industrial'
          ) {
            hit = isQuarter
              ? prob(resolvedStyle === 'deephouse' ? 0.92 : 0.96)
              : prob(
                  resolvedStyle === 'techno' || resolvedStyle === 'industrial' || resolvedStyle === 'hardtechno'
                    ? 0.14
                    : 0.08
                );
          } else if (resolvedStyle === 'minimal' || resolvedStyle === 'dub') {
            hit = isQuarter ? prob(0.88) : barPos === 14 && prob(0.45);
          } else if (resolvedStyle === 'electro' || resolvedStyle === 'miami') {
            hit =
              barPos === 0 ||
              (barPos === 6 && prob(0.85)) ||
              (barPos === 10 && prob(0.8)) ||
              (barPos === 3 && prob(0.45)) ||
              prob(0.08);
          } else if (resolvedStyle === 'jersey') {
            hit =
              barPos === 0 ||
              barPos === 4 ||
              barPos === 8 ||
              (barPos === 11 && prob(0.9)) ||
              (barPos === 14 && prob(0.9));
          } else if (resolvedStyle === 'reggaeton') {
            hit = isQuarter ? prob(0.96) : false;
          } else if (resolvedStyle === 'amapiano') {
            hit = isQuarter
              ? prob(0.94)
              : ((barPos === 14 && s >= 16 && prob(0.7)) || prob(0.05));
          } else if (resolvedStyle === 'drill') {
            hit =
              s === 0 ||
              (barPos === 6 && prob(0.75)) ||
              (barPos === 12 && prob(0.8)) ||
              (s >= 16 && barPos === 0 && prob(0.9)) ||
              (s >= 16 && barPos === 3 && prob(0.7)) ||
              (s >= 16 && barPos === 10 && prob(0.7));
          } else if (resolvedStyle === 'phonk') {
            hit =
              barPos === 0 ||
              (barPos === 3 && prob(0.7)) ||
              (barPos === 6 && prob(0.65)) ||
              (barPos === 8 && prob(0.85)) ||
              (barPos === 14 && prob(0.55));
          } else if (resolvedStyle === 'hyperpop') {
            hit =
              barPos === 0 ||
              (barPos === 3 && prob(0.78)) ||
              (barPos === 6 && prob(0.75)) ||
              (barPos === 8 && prob(0.85)) ||
              (barPos === 11 && prob(0.7)) ||
              (barPos === 14 && prob(0.75));
          } else if (resolvedStyle === 'trap') {
            hit =
              s === 0 ||
              (barPos === 3 && prob(0.55)) ||
              (barPos === 6 && prob(0.45)) ||
              (barPos === 10 && prob(0.75)) ||
              (barPos === 14 && prob(0.45)) ||
              (s >= 16 && barPos === 0 && prob(0.85)) ||
              prob(0.06);
          } else if (resolvedStyle === 'garage') {
            hit =
              barPos === 0 ||
              (barPos === 6 && prob(0.72)) ||
              (barPos === 10 && prob(0.82)) ||
              (s > 16 && barPos === 14 && prob(0.5)) ||
              prob(0.06);
          } else if (resolvedStyle === 'lofi') {
            hit =
              barPos === 0 ||
              (barPos === 7 && prob(0.65)) ||
              (barPos === 10 && prob(0.85)) ||
              (barPos === 15 && prob(0.28));
          } else if (resolvedStyle === 'jungle' || resolvedStyle === 'dnb') {
            hit = barPos === 0 || (barPos === 10 && prob(0.92)) || (barPos === 2 && prob(0.25));
          } else if (resolvedStyle === 'afro' || resolvedStyle === 'afro68') {
            hit =
              s % 6 === 0
                ? prob(0.82)
                : (s % 12 === 9 || s % 12 === 3) && prob(0.58);
          } else if (resolvedStyle === 'poly') {
            hit = s % 3 === 0 ? prob(0.82) : prob(0.14);
          } else if (resolvedStyle === 'synthpop' || resolvedStyle === 'chiptune') {
            hit = isQuarter
              ? prob(0.88)
              : ((barPos === 7 || barPos === 10) && prob(0.45));
          } else {
            hit =
              barPos === 0 ||
              (barPos === 10 && prob(0.85)) ||
              (barPos === 3 && prob(0.4)) ||
              (barPos === 7 && prob(0.35)) ||
              prob(0.1);
          }
          accent = hit && (s === 0 || isQuarter);
        } else if (partIdx === 1) {
          if (resolvedStyle === 'trap' || resolvedStyle === 'phonk') {
            hit =
              resolvedStyle === 'phonk'
                ? (isBackbeat ? prob(0.92) : ((barPos === 15 || barPos === 7) && prob(0.42)))
                : (isHalfBackbeat ? prob(0.95) : ((barPos === 7 || barPos === 15) && prob(0.32)));
          } else if (resolvedStyle === 'drill') {
            hit =
              s === 8 ||
              s === 26 ||
              (s === 24 && prob(0.3)) ||
              (barPos === 15 && prob(0.25));
          } else if (resolvedStyle === 'reggaeton') {
            hit = barPos === 3 || barPos === 6 || barPos === 11 || barPos === 14;
          } else if (resolvedStyle === 'amapiano') {
            hit =
              (barPos === 3 && prob(0.85)) ||
              (barPos === 6 && prob(0.75)) ||
              (barPos === 11 && prob(0.85)) ||
              (barPos === 14 && prob(0.55));
          } else if (resolvedStyle === 'lofi') {
            hit = isBackbeat ? prob(0.92) : ((barPos === 15 || barPos === 7) && prob(0.35));
          } else if (resolvedStyle === 'jungle' || resolvedStyle === 'breakbeat' || resolvedStyle === 'dnb') {
            hit = isBackbeat
              ? prob(0.94)
              : ((barPos === 7 || barPos === 9 || barPos === 14 || barPos === 15) && prob(0.48));
          } else if (resolvedStyle === 'minimal' || resolvedStyle === 'dub') {
            hit = isBackbeat ? prob(0.55) : ((barPos === 11 || barPos === 15) && prob(0.22));
          } else if (resolvedStyle === 'afro' || resolvedStyle === 'afro68') {
            hit = s % 6 === 3 ? prob(0.75) : prob(0.14);
          } else if (
            resolvedStyle === 'house' ||
            resolvedStyle === 'deephouse' ||
            resolvedStyle === 'techhouse' ||
            resolvedStyle === 'melodic'
          ) {
            hit = isBackbeat ? prob(0.65) : (isSixteenth && prob(0.16));
          } else if (resolvedStyle === 'garage') {
            hit = isBackbeat ? prob(0.82) : ((barPos === 7 || barPos === 11) && prob(0.42));
          } else {
            hit = isBackbeat ? prob(0.9) : ((barPos === 7 || barPos === 9 || barPos === 15) && prob(0.28));
          }
          accent = hit && (isBackbeat || isHalfBackbeat);
        } else if (partIdx === 2) {
          if (resolvedStyle === 'trap' || resolvedStyle === 'drill') {
            hit = isHalfBackbeat ? prob(0.9) : (s === stepCount - 1 && prob(0.3));
          } else if (resolvedStyle === 'afro' || resolvedStyle === 'afro68' || resolvedStyle === 'amapiano') {
            hit = s % 12 === 4 ? prob(0.45) : (isBackbeat && prob(0.35));
          } else {
            hit = isBackbeat
              ? prob(
                  resolvedStyle === 'house' ||
                    resolvedStyle === 'deephouse' ||
                    resolvedStyle === 'techhouse' ||
                    resolvedStyle === 'melodic' ||
                    resolvedStyle === 'techno' ||
                    resolvedStyle === 'hardtechno' ||
                    resolvedStyle === 'jersey' ||
                    resolvedStyle === 'hyperpop' ||
                    resolvedStyle === 'garage'
                    ? 0.85
                    : 0.45
                )
              : prob(0.06);
          }
          accent = hit && isBackbeat;
        } else if (partIdx === 3) {
          if (resolvedStyle === 'trap' || resolvedStyle === 'drill' || resolvedStyle === 'phonk') {
            hit = resolvedStyle === 'drill'
              ? (barPos % 3 === 0 || (isSixteenth && prob(0.45)))
              : (isSixteenth ? prob(0.68) : prob(0.9));
            if (hit && isSixteenth && prob(0.38)) {
              stepProb = prob(0.5) ? 0.75 : 0.5;
            }
          } else if (resolvedStyle === 'amapiano' || resolvedStyle === 'reggaeton') {
            hit = prob(0.95);
          } else if (resolvedStyle === 'minimal' || resolvedStyle === 'dub') {
            hit = isOffbeat8th ? prob(0.85) : prob(0.28);
          } else if (
            resolvedStyle === 'jungle' ||
            resolvedStyle === 'dnb' ||
            resolvedStyle === 'chiptune' ||
            resolvedStyle === 'hyperpop' ||
            resolvedStyle === 'hardtechno'
          ) {
            hit = prob(0.86);
          } else if (resolvedStyle === 'lofi') {
            hit = s % 2 === 0 ? prob(0.88) : prob(0.26);
            if (hit && s % 2 === 1 && prob(0.4)) stepProb = 0.5;
          } else if (
            resolvedStyle === 'deephouse' ||
            resolvedStyle === 'techhouse' ||
            resolvedStyle === 'melodic' ||
            resolvedStyle === 'garage'
          ) {
            hit = isOffbeat8th ? prob(0.82) : prob(0.48);
            if (hit && isSixteenth && prob(0.32)) stepProb = 0.75;
          } else if (resolvedStyle === 'house') {
            hit = isOffbeat8th ? prob(0.62) : prob(0.5);
          } else {
            hit = isSixteenth ? prob(0.54) : prob(0.7);
          }
          accent = hit && (isOffbeat8th || prob(0.22));
        } else if (partIdx === 4) {
          if (resolvedStyle === 'trap' || resolvedStyle === 'drill' || resolvedStyle === 'phonk') {
            hit = (barPos === 14 && prob(0.55)) || prob(0.05);
          } else {
            hit = isOffbeat8th
              ? prob(
                  resolvedStyle === 'house' ||
                    resolvedStyle === 'deephouse' ||
                    resolvedStyle === 'techhouse' ||
                    resolvedStyle === 'melodic' ||
                    resolvedStyle === 'hardtechno' ||
                    resolvedStyle === 'techno'
                    ? 0.78
                    : 0.42
                )
              : prob(0.07);
          }
          accent = hit && isOffbeat8th;
        } else if (partIdx === 5) {
          hit =
            resolvedStyle === 'amapiano'
              ? ((barPos === 6 || barPos === 9 || barPos === 14 || barPos === 11) && prob(0.68))
              : resolvedStyle === 'afro' || resolvedStyle === 'afro68'
                ? prob(0.44)
                : !isQuarter && prob(0.2);
          accent = hit && prob(0.32);
        } else if (partIdx === 6) {
          hit =
            resolvedStyle === 'phonk'
              ? ((barPos % 2 === 0 && prob(0.65)) || prob(0.22))
              : resolvedStyle === 'jersey'
                ? ((barPos === 6 || barPos === 14) && prob(0.82))
                : resolvedStyle === 'afro' || resolvedStyle === 'afro68'
                  ? prob(0.46)
                  : resolvedStyle === 'trap' || resolvedStyle === 'drill'
                    ? (!isQuarter && prob(0.18))
                    : prob(0.22);
          accent = hit && prob(0.35);
          if (hit && (resolvedStyle === 'trap' || resolvedStyle === 'drill') && prob(0.4)) stepProb = 0.75;
        } else if (partIdx === 7) {
          hit =
            resolvedStyle === 'trap' || resolvedStyle === 'drill'
              ? (s === 0 && prob(0.6)) || (barPos === 10 && prob(0.38)) || (barPos === 14 && prob(0.35))
              : resolvedStyle === 'melodic'
                ? (s % 3 === 0 ? prob(0.65) : prob(0.2))
                : (s === 0 && prob(0.42)) || (!isQuarter && prob(0.24));
          accent = hit && prob(0.4);
        }

        steps[s] = {
          active: hit,
          accent,
          ...(stepProb ? { probability: stepProb } : {}),
        };
      }
    }

    const pool = profile.samplePools[partIdx] ?? profile.samplePools[6];
    const sampleId = pickNonRepeatingSample(resolvedStyle, partIdx, part.sampleId, pool);

    // Style-tailored timbre variation (zero artifact, always resets custom slice trim)
    let pitch = 0;
    let pan = 0;
    let decay = part.decay;
    let drive = 0;
    let delaySend = part.delaySend;
    let reverbSend = part.reverbSend;
    let cutoff = part.filter.cutoff;

    if (partIdx === 0) {
      pitch = Math.round(randRange(-1.5, 1.5) * 2) / 2;
      decay = resolvedStyle === 'trap' || resolvedStyle === 'miami'
        ? randRange(0.84, 1.0)
        : randRange(0.72, 0.96);
      drive = profile.driveRange
        ? randRange(profile.driveRange[0], profile.driveRange[1])
        : resolvedStyle === 'lofi'
          ? randRange(0.08, 0.22)
          : 0;
      cutoff = resolvedStyle === 'lofi' ? randRange(3600, 6200) : randRange(12000, 18000);
    } else if (partIdx >= 5) {
      pitch =
        resolvedStyle === 'chiptune'
          ? [-12, -7, -5, 0, 5, 7, 12][Math.floor(Math.random() * 7)]
          : Math.round(randRange(-5, 5));
      pan = Math.round(randRange(-0.42, 0.42) * 20) / 20;
      delaySend = resolvedStyle === 'dub' || resolvedStyle === 'trap'
        ? randRange(0.24, 0.48)
        : randRange(0.1, 0.35);
      reverbSend = randRange(0.12, 0.42);
      cutoff = resolvedStyle === 'lofi' ? randRange(2200, 5800) : randRange(9500, 17500);
    } else {
      pitch = Math.round(randRange(-3, 3));
      decay = randRange(0.55, 0.96);
      drive = profile.driveRange ? randRange(0, profile.driveRange[1] * 0.7) : 0;
      cutoff =
        resolvedStyle === 'lofi'
          ? randRange(4800, 8800)
          : partIdx >= 2 && partIdx <= 4
            ? randRange(13500, 17500)
            : randRange(9000, 16500);
    }

    return {
      ...part,
      sampleId,
      sampleStart: 0,
      sampleEnd: 1,
      pitch,
      pan,
      decay,
      drive,
      delaySend,
      reverbSend,
      filter: {
        ...part.filter,
        cutoff,
      },
      steps,
    };
  });

  const bpm = Math.round(randRange(profile.bpmRange[0], profile.bpmRange[1]));
  const swing = Math.round(randRange(profile.swingRange[0], profile.swingRange[1]) * 100) / 100;
  const humanize = Math.round(randRange(profile.humanizeRange[0], profile.humanizeRange[1]) * 100) / 100;

  return {
    ...current,
    bpm: options.style === 'smart' ? current.bpm : bpm,
    swing,
    humanize,
    name: `RND ${profile.label} · ${stepCount}ST`,
    stepCount,
    parts: newParts,
  };
}
