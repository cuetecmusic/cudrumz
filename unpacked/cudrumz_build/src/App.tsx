import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dices,
  Download,
  FolderOpen,
  Palette,
  Percent,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioEngine } from './audio/engine';
import {
  createEmptyInitPattern,
  FACTORY_PRESETS,
  generateRandomPartSteps,
  generateRandomPattern,
  MAX_STEPS,
  normalizePatternSteps,
  updatePatternStepCount,
} from './audio/randomizer';
import { BUILTIN_SAMPLES } from './audio/sampleBank';
import {
  DrumPart,
  FilterType,
  InsertFxType,
  LoopFxState,
  PatternState,
  RandomStyle,
  SampleDef,
  SkinId,
  XyPadTarget,
} from './audio/types';
import { FxVisualizer } from './components/FxVisualizer';
import { LoopFxRack } from './components/LoopFxRack';
import { OledDisplay } from './components/OledDisplay';
import { RotaryKnob } from './components/RotaryKnob';
import { StepSequencer } from './components/StepSequencer';
import { XyKaossPad } from './components/XyKaossPad';

const STORAGE_KEY = 'cudrumz_saved_pattern_v1';
const USER_PRESETS_KEY = 'cudrumz_user_presets_v1';
const SKIN_STORAGE_KEY = 'cudrumz_skin_v1';
const MAX_HISTORY = 30;

const SKIN_OPTIONS: { id: SkinId; label: string; swatches: [string, string, string] }[] = [
  { id: 'classic', label: 'classic', swatches: ['#2a4a75', '#ff5500', '#38bdf8'] },
  { id: 'cream', label: 'cream', swatches: ['#f5efe3', '#cbd5e1', '#ff5500'] },
];

function loadStoredSkin(): SkinId {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    if (raw === 'classic' || raw === 'cream') return raw;
  } catch {
    // ignore storage errors
  }
  return 'classic';
}

function clonePattern(p: PatternState): PatternState {
  return JSON.parse(JSON.stringify(p)) as PatternState;
}

function loadStoredUserPresets(): PatternState[] {
  try {
    const raw = localStorage.getItem(USER_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => normalizePatternSteps(item as PatternState));
  } catch {
    return [];
  }
}

const SCALE_SEMITONES = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12, 15];

const RANDOM_STYLE_OPTIONS: { id: RandomStyle; label: string }[] = [
  { id: 'smart', label: 'smart mix' },
  { id: 'techno', label: 'techno 4x4' },
  { id: 'minimal', label: 'minimal' },
  { id: 'house', label: 'house' },
  { id: 'electro', label: 'electro 808' },
  { id: 'breakbeat', label: 'breakbeat' },
  { id: 'jungle', label: 'jungle 165' },
  { id: 'trap', label: 'trap' },
  { id: 'afro', label: 'afro perc' },
  { id: 'euclidean', label: 'euclidean' },
  { id: 'chaos', label: 'idm chaos' },
];

function detectInstalledAndroidApp(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('platform') === 'android') return true;
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
    }
  ).Capacitor;
  if (cap) {
    if (cap.getPlatform?.() === 'android') return true;
    if (cap.isNativePlatform?.() && isAndroid) return true;
  }
  if (!isAndroid) return false;
  const isWebView = /;\s*wv\)/i.test(ua) || /\bVersion\/\d+\.\d+\b/i.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    document.referrer.startsWith('android-app://');
  return isWebView || isStandalone;
}

export default function App() {
  const [isAndroidApp] = useState<boolean>(() => detectInstalledAndroidApp());

  const [pattern, setPattern] = useState<PatternState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return normalizePatternSteps(JSON.parse(saved) as PatternState);
    } catch {
      // Ignore storage parse failure
    }
    return createEmptyInitPattern();
  });

  const [selectedPartId, setSelectedPartId] = useState<number>(0);
  const [skin, setSkin] = useState<SkinId>(() => loadStoredSkin());
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [customSamples, setCustomSamples] = useState<SampleDef[]>([]);
  const [userPresets, setUserPresets] = useState<PatternState[]>(() => loadStoredUserPresets());

  const handleCycleSkin = useCallback(() => {
    setSkin((prev) => {
      const idx = SKIN_OPTIONS.findIndex((s) => s.id === prev);
      const next = SKIN_OPTIONS[(idx + 1) % SKIN_OPTIONS.length].id;
      try {
        localStorage.setItem(SKIN_STORAGE_KEY, next);
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  // In-chassis picker overlays (prevents mobile Chrome dropdown/selection toolbars)
  const [overlay, setOverlay] = useState<
    'none' | 'samples' | 'styles' | 'presets' | 'savePreset'
  >('none');
  const [presetNameInput, setPresetNameInput] = useState('my groove');

  // Randomizer controls (up to 64 steps, swaps samples by default)
  const [randomStyle, setRandomStyle] = useState<RandomStyle>('smart');
  const [randomizeSamples, setRandomizeSamples] = useState<boolean>(true);

  // XY Touch Pad & 4 Mode Buttons
  const [gateArp, setGateArp] = useState(false);
  const [touchScale, setTouchScale] = useState(false);
  const [masterFxMode, setMasterFxMode] = useState(false);
  const [mfxHold, setMfxHold] = useState(true);
  const [xyPos, setXyPos] = useState<{ x: number; y: number }>({ x: 0.72, y: 0.25 });

  const [probMode, setProbMode] = useState(false);
  const [writeNotice, setWriteNotice] = useState(false);
  const [presetSaveNotice, setPresetSaveNotice] = useState(false);
  const [exportingWav, setExportingWav] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [loopFx, setLoopFx] = useState<LoopFxState>({
    hpFilter: false,
    lpFilter: false,
    hpCutoff: 480,
    lpCutoff: 1100,
    filterResonance: 2.8,
    stutter: 'none',
    tapeStop: false,
    flanger: false,
    reverb: false,
  });
  const tapTimesRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const historyRef = useRef<{
    past: PatternState[];
    future: PatternState[];
    lastCoalesceAt: number;
  }>({
    past: [],
    future: [],
    lastCoalesceAt: 0,
  });
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  const patternRef = useRef(pattern);
  const isPlayingRef = useRef(isPlaying);
  const loopFxRef = useRef(loopFx);

  patternRef.current = pattern;
  isPlayingRef.current = isPlaying;
  loopFxRef.current = loopFx;

  useEffect(() => {
    audioEngine.setPatternRef(pattern);
  }, [pattern]);

  useEffect(() => {
    audioEngine.setLoopFx(loopFx);
  }, [loopFx]);

  const selectedPart = pattern.parts[selectedPartId] ?? pattern.parts[0];
  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const currentSample = allSamples.find((s) => s.id === selectedPart.sampleId);

  const xyTarget: XyPadTarget =
    loopFx.flanger && loopFx.reverb
      ? 'loopFlangerReverb'
      : loopFx.hpFilter && loopFx.lpFilter
        ? 'loopDualFilter'
        : loopFx.hpFilter
          ? 'loopHpFilter'
          : loopFx.lpFilter
            ? 'loopLpFilter'
            : loopFx.flanger
              ? 'loopFlanger'
              : loopFx.reverb
                ? 'loopReverb'
                : touchScale
                  ? 'touchScale'
                  : masterFxMode
                    ? 'masterFx'
                    : pattern.effects.activeIfx === 'delay'
                      ? 'delayFx'
                      : 'partFilter';

  const commitPattern = useCallback(
    (updater: (prev: PatternState) => PatternState, coalescable = false) => {
      const prev = patternRef.current;
      const next = updater(prev);
      if (next === prev) return;

      const hist = historyRef.current;
      const now = performance.now();
      const shouldCoalesce =
        coalescable && hist.past.length > 0 && now - hist.lastCoalesceAt < 450;

      if (!shouldCoalesce) {
        hist.past = [...hist.past.slice(-(MAX_HISTORY - 1)), clonePattern(prev)];
      }
      hist.future = [];
      hist.lastCoalesceAt = coalescable ? now : 0;

      patternRef.current = next;
      setPattern(next);
      setHistoryMeta({
        canUndo: hist.past.length > 0,
        canRedo: false,
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    const hist = historyRef.current;
    if (hist.past.length === 0) return;
    const previous = hist.past[hist.past.length - 1];
    hist.past = hist.past.slice(0, -1);
    hist.future = [...hist.future.slice(-(MAX_HISTORY - 1)), clonePattern(patternRef.current)];
    hist.lastCoalesceAt = 0;

    patternRef.current = previous;
    setPattern(previous);
    setHistoryMeta({
      canUndo: hist.past.length > 0,
      canRedo: hist.future.length > 0,
    });
  }, []);

  const handleRedo = useCallback(() => {
    const hist = historyRef.current;
    if (hist.future.length === 0) return;
    const next = hist.future[hist.future.length - 1];
    hist.future = hist.future.slice(0, -1);
    hist.past = [...hist.past.slice(-(MAX_HISTORY - 1)), clonePattern(patternRef.current)];
    hist.lastCoalesceAt = 0;

    patternRef.current = next;
    setPattern(next);
    setHistoryMeta({
      canUndo: hist.past.length > 0,
      canRedo: hist.future.length > 0,
    });
  }, []);

  const updateSelectedPart = useCallback(
    (updater: (part: DrumPart) => DrumPart, coalescable = false) => {
      commitPattern(
        (prev) => ({
          ...prev,
          parts: prev.parts.map((p) => (p.id === selectedPartId ? updater(p) : p)),
        }),
        coalescable
      );
    },
    [commitPattern, selectedPartId]
  );

  const handleTogglePlay = useCallback(async () => {
    if (isPlayingRef.current) {
      audioEngine.stop();
      setIsPlaying(false);
      setCurrentStep(-1);
    } else {
      setIsPlaying(true);
      await audioEngine.start(patternRef.current, (step) => {
        setCurrentStep(step);
      });
    }
  }, []);

  const handleStop = useCallback(() => {
    audioEngine.stop();
    setIsPlaying(false);
    setCurrentStep(-1);
  }, []);

  const handleTriggerPart = useCallback(async (partId: number, pitchOffset = 0) => {
    await audioEngine.ensureInitialized(patternRef.current.effects);
    const part = patternRef.current.parts[partId];
    if (!part) return;
    audioEngine.triggerPart(part, undefined, true, pitchOffset);
  }, []);

  const handleRandomPattern = useCallback(
    async (overrideStyle?: RandomStyle) => {
      await audioEngine.ensureInitialized(patternRef.current.effects);
      commitPattern((prev) =>
        generateRandomPattern(prev, {
          style: overrideStyle ?? randomStyle,
          randomizeSamples,
        })
      );
    },
    [commitPattern, randomStyle, randomizeSamples]
  );

  const handleRandomPart = useCallback(async () => {
    await audioEngine.ensureInitialized(patternRef.current.effects);
    commitPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) =>
        p.id === selectedPartId
          ? { ...p, steps: generateRandomPartSteps(p.id, prev.stepCount) }
          : p
      ),
    }));
  }, [commitPattern, selectedPartId]);

  const handleClearPart = useCallback(() => {
    updateSelectedPart((p) => ({
      ...p,
      steps: p.steps.map(() => ({ active: false, accent: false })),
    }));
  }, [updateSelectedPart]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2200);
    recent.push(now);
    tapTimesRef.current = recent.slice(-5);
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) sum += recent[i] - recent[i - 1];
      const avgMs = sum / (recent.length - 1);
      const bpm = Math.max(60, Math.min(200, Math.round(60000 / avgMs)));
      commitPattern((prev) => ({ ...prev, bpm }), true);
    }
  };

  const handleWrite = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(patternRef.current));
      setWriteNotice(true);
      window.setTimeout(() => setWriteNotice(false), 1200);
    } catch {
      // ignore
    }
  };

  const persistUserPresets = (list: PatternState[]) => {
    setUserPresets(list);
    try {
      localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota errors cleanly
    }
  };

  const handleOpenSavePreset = () => {
    const curName = patternRef.current.name;
    setPresetNameInput(curName === 'init pattern' ? 'my groove' : curName);
    setOverlay('savePreset');
  };

  const handleSaveUserPreset = (overwriteId?: string) => {
    const cleanName = (presetNameInput.trim() || patternRef.current.name || 'user preset').slice(0, 26);
    const id = overwriteId ?? `user-${Date.now()}`;
    const snapshot: PatternState = {
      ...clonePattern(patternRef.current),
      id,
      name: cleanName,
    };

    const nextList = overwriteId
      ? userPresets.map((p) => (p.id === overwriteId ? snapshot : p))
      : [snapshot, ...userPresets].slice(0, 24);

    persistUserPresets(nextList);
    patternRef.current = snapshot;
    setPattern(snapshot);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
    setOverlay('none');
    setPresetSaveNotice(true);
    window.setTimeout(() => setPresetSaveNotice(false), 1300);
  };

  const handleDeleteUserPreset = (id: string) => {
    persistUserPresets(userPresets.filter((p) => p.id !== id));
  };

  const handleExportWav = async () => {
    if (exportingWav) return;
    setExportingWav(true);
    try {
      const wavBlob = await audioEngine.renderSequenceToWav(
        patternRef.current,
        loopFxRef.current,
        xyPos
      );
      const slug =
        patternRef.current.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'sequence';
      const filename = `cudrumz-${slug}-${Math.round(patternRef.current.bpm)}bpm-${patternRef.current.stepCount}st.wav`;
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportSuccess(true);
      window.setTimeout(() => setExportSuccess(false), 1400);
    } catch {
      // ignore export errors gracefully
    } finally {
      setExportingWav(false);
    }
  };

  const handleUploadSample = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await audioEngine.ensureInitialized(pattern.effects);
      const arrayBuf = await file.arrayBuffer();
      const id = `custom-${Date.now()}`;
      await audioEngine.registerCustomSample(id, arrayBuf);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 22);
      const newSample: SampleDef = {
        id,
        name: cleanName,
        shortName: cleanName.slice(0, 6).toUpperCase(),
        category: 'synth',
        kit: 'User',
        isCustom: true,
      };
      setCustomSamples((prev) => [...prev, newSample]);
      updateSelectedPart((p) => ({ ...p, sampleId: id }));
      setOverlay('none');
    } finally {
      e.target.value = '';
    }
  };

  const handleXyChange = useCallback(
    async (x: number, y: number, isDown = false) => {
      setXyPos({ x, y });
      if (
        loopFxRef.current.hpFilter ||
        loopFxRef.current.lpFilter ||
        loopFxRef.current.flanger ||
        loopFxRef.current.reverb
      ) {
        audioEngine.setLoopFxXy(x, y);
        if (loopFxRef.current.hpFilter || loopFxRef.current.lpFilter) {
          const hpCut = Math.round(60 * Math.pow(6500 / 60, x));
          const lpCut = Math.round(120 * Math.pow(16000 / 120, x));
          const res = Number((0.7 + y * 9.5).toFixed(1));
          setLoopFx((prev) => ({
            ...prev,
            hpCutoff: prev.hpFilter ? hpCut : prev.hpCutoff,
            lpCutoff: prev.lpFilter ? lpCut : prev.lpCutoff,
            filterResonance: res,
          }));
        }
        void audioEngine.ensureInitialized(patternRef.current.effects);
        return;
      }
      await audioEngine.ensureInitialized(patternRef.current.effects);

      if (touchScale) {
        const noteIdx = Math.min(SCALE_SEMITONES.length - 1, Math.floor(x * SCALE_SEMITONES.length));
        const semi = SCALE_SEMITONES[noteIdx];
        const cutoff = 180 * Math.pow(16000 / 180, y);
        updateSelectedPart(
          (p) => ({
            ...p,
            filter: { ...p.filter, cutoff },
          }),
          true
        );
        if (isDown) {
          audioEngine.triggerPart(patternRef.current.parts[selectedPartId], undefined, true, semi);
        }
      } else if (masterFxMode) {
        const cutoff = 90 * Math.pow(18000 / 90, x);
        const resonance = 0.6 + y * 13;
        commitPattern(
          (prev) => ({
            ...prev,
            effects: {
              ...prev.effects,
              masterFilter: { ...prev.effects.masterFilter, cutoff, resonance },
            },
          }),
          true
        );
      } else if (patternRef.current.effects.activeIfx === 'delay') {
        const time = 0.06 + x * 0.54;
        const feedback = y * 0.82;
        commitPattern(
          (prev) => ({
            ...prev,
            effects: {
              ...prev.effects,
              delay: { ...prev.effects.delay, enabled: true, time, feedback },
            },
          }),
          true
        );
      } else {
        const cutoff = 90 * Math.pow(18000 / 90, x);
        const resonance = 0.6 + y * 15;
        updateSelectedPart(
          (p) => ({
            ...p,
            filter: { ...p.filter, cutoff, resonance },
          }),
          true
        );
      }
    },
    [commitPattern, touchScale, masterFxMode, selectedPartId, updateSelectedPart]
  );

  const handleArpTick = useCallback(
    (x: number, _y: number) => {
      const part = patternRef.current.parts[selectedPartId];
      if (!part) return;
      const semi = touchScale
        ? SCALE_SEMITONES[Math.min(SCALE_SEMITONES.length - 1, Math.floor(x * SCALE_SEMITONES.length))]
        : 0;
      audioEngine.triggerPart(part, undefined, false, semi);
    },
    [selectedPartId, touchScale]
  );

  const cycleSample = (dir: -1 | 1) => {
    const idx = allSamples.findIndex((s) => s.id === selectedPart.sampleId);
    const nextIdx = (idx + dir + allSamples.length) % allSamples.length;
    updateSelectedPart((p) => ({ ...p, sampleId: allSamples[nextIdx].id }));
  };

  const cyclePreset = (dir: -1 | 1) => {
    const combinedPresets = [...userPresets, ...FACTORY_PRESETS];
    const idx = combinedPresets.findIndex((p) => p.id === pattern.id);
    const cur = idx === -1 ? 0 : idx;
    const next = (cur + dir + combinedPresets.length) % combinedPresets.length;
    commitPattern(() => clonePattern(combinedPresets[next]));
  };

  const ifxTypes: InsertFxType[] = ['delay', 'reverb', 'filter', 'chorus'];
  const activeIfx = pattern.effects.activeIfx;

  const ifxPrimaryValue =
    activeIfx === 'delay'
      ? pattern.effects.delay.mix
      : activeIfx === 'reverb'
        ? pattern.effects.reverb.mix
        : activeIfx === 'filter'
          ? pattern.effects.masterFilter.cutoff
          : pattern.effects.chorus.mix;

  const ifxEditValue =
    activeIfx === 'delay'
      ? pattern.effects.delay.time
      : activeIfx === 'reverb'
        ? pattern.effects.reverb.decay
        : activeIfx === 'filter'
          ? pattern.effects.masterFilter.resonance
          : pattern.effects.chorus.rate;

  const setIfxPrimary = (v: number) => {
    commitPattern((prev) => {
      const fx = { ...prev.effects };
      if (activeIfx === 'delay') fx.delay = { ...fx.delay, enabled: v > 0.005, mix: v };
      else if (activeIfx === 'reverb') fx.reverb = { ...fx.reverb, enabled: v > 0.005, mix: v };
      else if (activeIfx === 'filter')
        fx.masterFilter = { ...fx.masterFilter, cutoff: v };
      else fx.chorus = { ...fx.chorus, enabled: v > 0.005, mix: v };
      return { ...prev, effects: fx };
    }, true);
  };

  const setIfxEdit = (v: number) => {
    commitPattern((prev) => {
      const fx = { ...prev.effects };
      if (activeIfx === 'delay') fx.delay = { ...fx.delay, time: v };
      else if (activeIfx === 'reverb') fx.reverb = { ...fx.reverb, decay: v };
      else if (activeIfx === 'filter')
        fx.masterFilter = { ...fx.masterFilter, resonance: v };
      else fx.chorus = { ...fx.chorus, rate: v };
      return { ...prev, effects: fx };
    }, true);
  };

  const handleToggleStep = (partId: number, stepIndex: number, accentMode?: boolean) => {
    commitPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => {
        if (p.id !== partId) return p;
        const nextSteps = [...p.steps];
        const cur = nextSteps[stepIndex];
        if (accentMode) {
          nextSteps[stepIndex] = { ...cur, active: true, accent: !cur.accent };
        } else {
          nextSteps[stepIndex] = {
            active: !cur.active,
            accent: cur.active ? false : cur.accent,
            ...(cur.active ? {} : cur.probability !== undefined ? { probability: cur.probability } : {}),
          };
        }
        return { ...p, steps: nextSteps };
      }),
    }));
  };

  const handleCycleStepProbability = (partId: number, stepIndex: number) => {
    commitPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => {
        if (p.id !== partId) return p;
        const nextSteps = [...p.steps];
        const cur = nextSteps[stepIndex];
        const curProb = cur.probability ?? 1;
        let nextProb: number | undefined;
        if (!cur.active) {
          nextProb = 0.75;
        } else if (curProb >= 0.99) {
          nextProb = 0.75;
        } else if (curProb >= 0.74) {
          nextProb = 0.5;
        } else if (curProb >= 0.49) {
          nextProb = 0.25;
        } else {
          nextProb = undefined;
        }
        nextSteps[stepIndex] = {
          active: true,
          accent: cur.accent,
          ...(nextProb !== undefined ? { probability: nextProb } : {}),
        };
        return { ...p, steps: nextSteps };
      }),
    }));
  };

  const handleToggleMutePart = (partId: number) => {
    commitPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === partId ? { ...p, mute: !p.mute } : p)),
    }));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleRandomPattern();
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        setSelectedPartId(idx);
        handleTriggerPart(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleRandomPattern, handleTriggerPart, handleUndo, handleRedo]);

  const activeStyleLabel =
    RANDOM_STYLE_OPTIONS.find((o) => o.id === randomStyle)?.label ?? 'smart mix';
  const isLightSkin = skin === 'cream';
  const activeSkinMeta = SKIN_OPTIONS.find((s) => s.id === skin) ?? SKIN_OPTIONS[0];

  return (
    <div
      data-skin={skin}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 te-stage-bg cu-text-primary flex items-center justify-center overflow-hidden select-none"
    >
      <div className={`cudrumz-stage${isAndroidApp ? ' is-android-app' : ''}`}>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleUploadSample}
          className="hidden"
        />

        {/* CUDRUMZ HARDWARE GROOVEBOX UNIT (WIDESCREEN ONLY) */}
        <main
          onContextMenu={(e) => e.preventDefault()}
          className="cudrumz-deck relative w-full max-w-[1280px] h-full lg:max-h-[780px] te-chassis flex flex-col justify-between overflow-hidden select-none"
        >

          {/* Subtle Machined Corner Chassis Screws */}
          <span aria-hidden="true" className="hidden sm:block te-screw absolute top-2 left-2 w-2 h-2 rounded-full pointer-events-none opacity-85 z-20" />
          <span aria-hidden="true" className="hidden sm:block te-screw absolute top-2 right-2 w-2 h-2 rounded-full pointer-events-none opacity-85 z-20" />
          <span aria-hidden="true" className="hidden sm:block te-screw absolute bottom-2 left-2 w-2 h-2 rounded-full pointer-events-none opacity-85 z-20" />
          <span aria-hidden="true" className="hidden sm:block te-screw absolute bottom-2 right-2 w-2 h-2 rounded-full pointer-events-none opacity-85 z-20" />

          {/* IN-CHASSIS PICKER OVERLAY */}
          {overlay !== 'none' && (
            <div className="absolute inset-0 z-30 te-overlay-scrim backdrop-blur-sm p-2.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between border-b cu-divider-b pb-1.5 shrink-0">
                <span className="text-xs font-mono-tech uppercase tracking-wider cu-text-primary font-semibold">
                  {overlay === 'styles'
                    ? 'select random style'
                    : overlay === 'presets'
                      ? `preset bank (${userPresets.length + FACTORY_PRESETS.length})`
                      : overlay === 'savePreset'
                        ? 'save current preset'
                        : `part ${selectedPart.id + 1} · sample bank (${allSamples.length})`}
                </span>
                <div className="flex items-center gap-2">
                  {overlay === 'samples' && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`te-key px-2.5 py-1 rounded text-[10px] font-mono-tech flex items-center gap-1 ${
                        isLightSkin ? 'text-sky-700 font-semibold' : 'text-sky-300'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                      <span>load audio</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOverlay('none')}
                    aria-label="Close"
                    className="te-key w-7 h-7 rounded flex items-center justify-center cu-text-primary"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {overlay === 'styles' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2 my-auto overflow-y-auto">
                  {RANDOM_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setRandomStyle(opt.id);
                        setOverlay('none');
                        handleRandomPattern(opt.id);
                      }}
                      className={`te-key h-10 rounded-lg px-2.5 text-[11px] font-mono-tech flex items-center justify-between transition-colors ${
                        randomStyle === opt.id
                          ? 'ring-1 ring-[#ff5500] cu-text-primary font-semibold'
                          : 'cu-text-primary'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {randomStyle === opt.id && (
                        <span className="w-2 h-2 rounded-full bg-[#ff5500] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              ) : overlay === 'savePreset' ? (
                <div className="flex flex-col gap-3 flex-1 overflow-y-auto py-1">
                  <div className="flex items-center gap-2 te-well rounded-lg p-2">
                    <input
                      type="text"
                      value={presetNameInput}
                      maxLength={26}
                      onChange={(e) => setPresetNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveUserPreset();
                      }}
                      placeholder="preset name..."
                      className="flex-1 min-w-0 te-input-field border rounded px-2.5 py-1.5 text-xs font-mono-tech focus:outline-none focus:ring-1 focus:ring-[#ff5500]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveUserPreset()}
                      className="px-3 py-1.5 rounded bg-[#ff5500] hover:bg-[#ff661a] text-white font-mono-tech text-xs font-semibold shrink-0"
                    >
                      save new
                    </button>
                  </div>

                  {userPresets.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-mono-tech uppercase tracking-wider cu-text-muted">
                        overwrite existing user preset
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {userPresets.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSaveUserPreset(preset.id)}
                            className="te-key h-10 rounded-lg px-2.5 text-left flex flex-col justify-center hover:ring-1 hover:ring-amber-400"
                          >
                            <span className="text-[10.5px] font-medium cu-text-primary truncate">
                              {preset.name}
                            </span>
                            <span
                              className={`text-[8.5px] font-mono-tech ${
                                isLightSkin ? 'text-amber-700' : 'text-amber-300/80'
                              }`}
                            >
                              overwrite · {preset.bpm} bpm
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : overlay === 'presets' ? (
                <div className="flex flex-col gap-2.5 overflow-y-auto flex-1 pr-1">
                  {userPresets.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <span
                        className={`text-[9.5px] font-mono-tech uppercase tracking-wider ${
                          isLightSkin ? 'text-emerald-700 font-semibold' : 'text-emerald-300/80'
                        }`}
                      >
                        user presets ({userPresets.length})
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {userPresets.map((preset) => (
                          <div
                            key={preset.id}
                            className={`te-key h-11 rounded-lg px-2 flex items-center justify-between gap-1 ${
                              pattern.id === preset.id
                                ? 'ring-1 ring-emerald-500 cu-text-primary font-semibold'
                                : 'cu-text-primary'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                commitPattern(() => clonePattern(preset));
                                setOverlay('none');
                              }}
                              className="flex-1 min-w-0 text-left flex flex-col justify-center h-full"
                            >
                              <span className="text-[10.5px] font-medium truncate">
                                {preset.name}
                              </span>
                              <span
                                className={`text-[8.5px] font-mono-tech ${
                                  isLightSkin ? 'text-emerald-700' : 'text-emerald-300/75'
                                }`}
                              >
                                {preset.bpm} bpm · {preset.stepCount} st
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUserPreset(preset.id)}
                              aria-label={`Delete ${preset.name}`}
                              className="p-1 cu-text-subtle hover:text-rose-500 shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-1">
                    <span className="text-[9.5px] font-mono-tech uppercase tracking-wider cu-text-muted">
                      factory presets ({FACTORY_PRESETS.length})
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                      {FACTORY_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            commitPattern(() => clonePattern(preset));
                            setOverlay('none');
                          }}
                          className={`te-key h-11 rounded-lg px-2.5 text-left flex flex-col justify-center transition-colors ${
                            pattern.id === preset.id
                              ? 'ring-1 ring-sky-500 cu-text-primary font-semibold'
                              : 'cu-text-primary'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 w-full">
                            <span className="text-[10.5px] font-medium truncate">{preset.name}</span>
                            {pattern.id === preset.id && (
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                            )}
                          </div>
                          <span className="text-[8.5px] font-mono-tech cu-text-muted">
                            {preset.bpm} bpm · {preset.stepCount} st
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-1.5 overflow-y-auto pr-1 flex-1 content-start">
                  {allSamples.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={async () => {
                        updateSelectedPart((p) => ({ ...p, sampleId: s.id }));
                        await audioEngine.ensureInitialized(pattern.effects);
                        const updated = { ...selectedPart, sampleId: s.id };
                        audioEngine.triggerPart(updated, undefined, true);
                        setOverlay('none');
                      }}
                      className={`te-key rounded-md px-2 py-1.5 text-left flex flex-col justify-between transition-colors ${
                        selectedPart.sampleId === s.id
                          ? 'ring-1 ring-[#ff5500] font-semibold'
                          : 'hover:brightness-105'
                      }`}
                    >
                      <span className="text-[10.5px] font-medium cu-text-primary truncate">{s.name}</span>
                      <span className="text-[8.5px] font-mono-tech cu-text-muted">
                        {s.category} · {s.kit}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* WIDESCREEN HARDWARE GROOVEBOX (ALWAYS ACTIVE)                     */}
          {/* ================================================================= */}
          <div className="relative z-10 cudrumz-deck-inner flex flex-col justify-between h-full min-h-0 overflow-hidden">
            {/* A. TOP HEADER, SKIN SWITCHER & PATTERN BAR */}
            <header className="flex items-center justify-between gap-1.5 lg:gap-2.5 border-b cu-divider-b pb-0.5 lg:pb-1.5 shrink-0">
              <div className="flex items-center gap-2 lg:gap-3.5 shrink-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPlaying
                        ? 'bg-[#ff5500] shadow-[0_0_8px_#ff5500]'
                        : isLightSkin
                          ? 'bg-slate-400'
                          : 'bg-sky-300/40'
                    }`}
                  />
                  <h1 className="text-sm lg:text-lg font-bold tracking-tight cu-text-primary lowercase">
                    cudrumz
                  </h1>
                </div>

                <div
                  className={`flex items-center ${
                    isAndroidApp ? 'gap-2.5 pl-2.5' : 'gap-1.5 lg:gap-3 pl-1.5 lg:pl-3'
                  } border-l cu-divider-l shrink-0`}
                >
                  <RotaryKnob
                    label="vol"
                    value={pattern.effects.masterVolume}
                    min={0}
                    max={1}
                    defaultValue={0.85}
                    size="xxs"
                    color="white"
                    inline
                    formatValue={(v) => `${Math.round(v * 100)}`}
                    onChange={(v) =>
                      commitPattern(
                        (p) => ({
                          ...p,
                          effects: { ...p.effects, masterVolume: v },
                        }),
                        true
                      )
                    }
                  />
                  <RotaryKnob
                    label="swg"
                    value={pattern.swing}
                    min={0}
                    max={0.55}
                    defaultValue={0}
                    size="xxs"
                    color="blue"
                    inline
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => commitPattern((p) => ({ ...p, swing: v }), true)}
                  />
                  <RotaryKnob
                    label="hum"
                    value={pattern.humanize ?? 0}
                    min={0}
                    max={1}
                    defaultValue={0}
                    size="xxs"
                    color="mint"
                    inline
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => commitPattern((p) => ({ ...p, humanize: v }), true)}
                  />
                  <RotaryKnob
                    label="bpm"
                    value={pattern.bpm}
                    min={60}
                    max={200}
                    defaultValue={126}
                    size="xxs"
                    color="orange"
                    inline
                    formatValue={(v) => `${Math.round(v)}`}
                    onChange={(v) =>
                      commitPattern((p) => ({ ...p, bpm: Math.round(v) }), true)
                    }
                  />
                </div>
              </div>

              {/* Teenage Engineering-style Machined Speaker Grille */}
              <div
                aria-hidden="true"
                className={`cu-show-speaker flex-1 items-center ${
                  isAndroidApp ? 'justify-end pr-1' : 'justify-center px-1'
                } min-w-0`}
              >
                <div className="te-well rounded-full px-2.5 py-1 flex items-center justify-center max-w-full overflow-hidden">
                  <svg
                    viewBox="0 0 112 18"
                    className="w-[62px] sm:w-[88px] lg:w-[126px] h-[11px] lg:h-[14px] shrink-0"
                  >
                    {Array.from({ length: 14 }, (_, col) =>
                      Array.from({ length: 3 }, (_, row) => {
                        const cx = 5 + col * 8 + (row === 1 ? 4 : 0);
                        if (cx > 107) return null;
                        const cy = 3.5 + row * 5.5;
                        const dist = Math.abs(col - 6.5);
                        const r = dist < 2.5 ? 1.55 : dist < 4.5 ? 1.35 : 1.15;
                        return (
                          <g key={`${col}-${row}`}>
                            <circle cx={cx} cy={cy + 0.35} r={r} fill="var(--cu-speaker-rim)" />
                            <circle cx={cx} cy={cy} r={r} fill="var(--cu-speaker-hole)" />
                          </g>
                        );
                      })
                    )}
                  </svg>
                </div>
              </div>

              {/* Hardware Skin Selector Button (Classic / Cream & Chrome) */}
              <button
                type="button"
                onClick={handleCycleSkin}
                title={`Switch hardware skin (current: ${activeSkinMeta.label})`}
                aria-label={`Switch hardware skin, current ${activeSkinMeta.label}`}
                className="te-key px-2 lg:px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-[8.5px] lg:text-[10px] font-mono-tech cu-text-primary shrink-0 active:scale-95 transition-transform whitespace-nowrap"
              >
                <Palette className="w-3 h-3 shrink-0 text-[#ff5500]" />
                <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                  {activeSkinMeta.swatches.map((hex, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 h-1.5 rounded-full border border-black/25"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span className="lowercase font-semibold">{activeSkinMeta.label}</span>
              </button>

              {/* Pattern & Randomizer Strip (Browser Header; on Android moved below XY Pad) */}
              {!isAndroidApp && (
                <div className="flex items-center gap-1 lg:gap-1.5 te-well px-1.5 lg:px-2.5 py-0.5 lg:py-1 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRandomPattern()}
                    className="px-2 lg:px-2.5 py-1 rounded bg-[#ff5500] hover:bg-[#ff661a] text-white font-semibold text-[9.5px] lg:text-[11px] lowercase flex items-center gap-1 active:scale-95 transition-transform whitespace-nowrap"
                  >
                    <Dices className="w-3 h-3 shrink-0" />
                    <span className="cu-hide-tablet">random</span>
                    <span className="cu-show-tablet">random pattern</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOverlay('styles')}
                    className="te-key px-1.5 lg:px-2.5 py-1 rounded text-[9px] lg:text-[10.5px] font-mono-tech cu-text-primary whitespace-nowrap max-w-[86px] lg:max-w-[134px] truncate"
                  >
                    {activeStyleLabel}
                  </button>

                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded te-oled">
                    <span className="text-[8.5px] lg:text-[10px] font-mono-tech text-sky-200/80">
                      steps
                    </span>
                    <input
                      type="range"
                      aria-label="Loop step count up to 64"
                      min={1}
                      max={MAX_STEPS}
                      value={pattern.stepCount}
                      onChange={(e) =>
                        commitPattern(
                          (p) => updatePatternStepCount(p, Number(e.target.value)),
                          true
                        )
                      }
                      className="w-10 lg:w-16 accent-[#ff5500] cursor-pointer"
                      style={{ touchAction: 'none' }}
                    />
                    <span className="text-[9.5px] lg:text-[11px] font-mono-tech font-bold text-white w-5 text-right">
                      {pattern.stepCount}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRandomizeSamples((v) => !v)}
                    className={`te-key px-1.5 lg:px-2 py-1 rounded text-[9px] lg:text-[10px] font-mono-tech whitespace-nowrap ${
                      randomizeSamples
                        ? isLightSkin
                          ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                          : 'text-sky-300 ring-1 ring-sky-400'
                        : 'cu-text-subtle'
                    }`}
                  >
                    rnd kit
                  </button>
                </div>
              )}
          </header>

          {/* B + C. MAIN WORKSPACE: LEFT (LOOP FX + 6-MODULE RACK + UTILITY BAR) | RIGHT (OLED + TRANSPORT + XY PAD) */}
          <div className="grid grid-cols-12 grid-rows-[minmax(0,1fr)] gap-1 lg:gap-3 flex-1 min-h-0 items-stretch overflow-hidden">

            {/* B. LEFT ZONE: Live Loop FX + Halved 6-Module Encoder & Effect Rack + Single-Row Utility Bar */}
            <div
              className={`${
                isAndroidApp ? 'col-span-8' : 'col-span-9'
              } flex flex-col justify-between gap-0.5 lg:gap-1.5 min-h-0 overflow-hidden`}
            >
              {/* Live Pattern Loop Performance FX */}
              <LoopFxRack
                loopFx={loopFx}
                isPlaying={isPlaying}
                skin={skin}
                onChange={(updater) => {
                  void audioEngine.ensureInitialized(patternRef.current.effects);
                  audioEngine.setLoopFxXy(xyPos.x, xyPos.y);
                  setLoopFx(updater);
                }}
                onReset={() =>
                  setLoopFx({
                    hpFilter: false,
                    lpFilter: false,
                    hpCutoff: 480,
                    lpCutoff: 1100,
                    filterResonance: 2.8,
                    stutter: 'none',
                    tapeStop: false,
                    flanger: false,
                    reverb: false,
                  })
                }
              />

              {/* Halved 6-Module Encoder & Effect Rack */}
              <div className="grid grid-cols-6 gap-0 te-well rounded-xl p-1 lg:p-1.5 shrink-0 overflow-hidden">
                {/* 1. Kit / Pattern / Utility */}
                <div className="flex flex-col items-center justify-between gap-0.5 px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase cu-text-muted leading-none shrink-0">
                    kit · pat
                  </span>
                  <div className="flex-1 w-full flex items-center justify-center">
                    <RotaryKnob
                      label="sample"
                      value={allSamples.findIndex((s) => s.id === selectedPart.sampleId)}
                      min={0}
                      max={Math.max(1, allSamples.length - 1)}
                      size="xxs"
                      color="white"
                      formatValue={() => currentSample?.shortName ?? 'usr'}
                      onChange={(v) => {
                        const idx = Math.round(v);
                        const s = allSamples[idx];
                        if (s) updateSelectedPart((p) => ({ ...p, sampleId: s.id }));
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-0.5 lg:gap-1 w-full shrink-0">
                    <button
                      type="button"
                      onClick={() => cyclePreset(-1)}
                      className="te-key cu-key-h rounded flex items-center justify-center leading-none text-[8px] lg:text-[9.5px] font-mono-tech cu-text-primary"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={() => cyclePreset(1)}
                      className="te-key cu-key-h rounded flex items-center justify-center leading-none text-[8px] lg:text-[9.5px] font-mono-tech cu-text-primary"
                    >
                      &gt;
                    </button>
                    <button
                      type="button"
                      onClick={handleRandomPart}
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech truncate px-0.5 ${
                        isLightSkin ? 'text-amber-700 font-semibold' : 'text-amber-300'
                      }`}
                    >
                      rnd pt
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech truncate px-0.5 ${
                        isLightSkin ? 'text-sky-700 font-semibold' : 'text-sky-300'
                      }`}
                    >
                      load
                    </button>
                    <button
                      type="button"
                      onClick={handleClearPart}
                      title="Clear active instrument steps"
                      className="te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech cu-text-subtle hover:text-rose-500 truncate px-0.5"
                    >
                      clr
                    </button>
                    <button
                      type="button"
                      onClick={handleWrite}
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech truncate px-0.5 ${
                        writeNotice
                          ? isLightSkin
                            ? 'ring-1 ring-emerald-600 text-emerald-700 font-semibold'
                            : 'ring-1 ring-emerald-400 text-emerald-400'
                          : 'cu-text-subtle'
                      }`}
                    >
                      {writeNotice ? 'ok' : 'save'}
                    </button>
                  </div>
                </div>

                {/* 2. Oscillator */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l cu-divider-l px-1 lg:px-2 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase cu-text-muted leading-none shrink-0">
                    oscillator
                  </span>
                  <div className="flex-1 w-full flex items-center justify-center">
                    <div className="grid grid-cols-2 gap-1.5 lg:gap-2.5 justify-items-center">
                      <RotaryKnob
                        label="pitch"
                        value={selectedPart.pitch}
                        min={-12}
                        max={12}
                        defaultValue={0}
                        size="xxs"
                        color="blue"
                        formatValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}`}
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, pitch: v }), true)}
                      />
                      <RotaryKnob
                        label="drive"
                        value={selectedPart.drive}
                        min={0}
                        max={1}
                        defaultValue={0.05}
                        size="xxs"
                        color="orange"
                        formatValue={(v) => `${Math.round(v * 100)}`}
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, drive: v }), true)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-0.5 w-full shrink-0">
                    <button
                      type="button"
                      onClick={() => setOverlay('samples')}
                      className={`te-key cu-key-h w-full px-1 rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[9px] font-mono-tech truncate ${
                        isLightSkin ? 'text-sky-700 font-semibold' : 'text-sky-300'
                      }`}
                    >
                      {currentSample?.shortName ?? 'sample'}
                    </button>
                    <div className="grid grid-cols-2 gap-0.5 lg:gap-1 w-full">
                      <button
                        type="button"
                        onClick={() => cycleSample(-1)}
                        className="te-key cu-key-h rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[9px] font-mono-tech cu-text-subtle"
                      >
                        prev
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleSample(1)}
                        className="te-key cu-key-h rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[9px] font-mono-tech cu-text-subtle"
                      >
                        next
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. Filter */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l cu-divider-l px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase cu-text-muted leading-none shrink-0">
                    filter
                  </span>
                  <div className="flex-1 w-full flex items-center justify-center">
                    <div className="grid grid-cols-3 gap-0.5 lg:gap-1 w-full justify-items-center">
                      <RotaryKnob
                        label="cutoff"
                        value={selectedPart.filter.cutoff}
                        min={80}
                        max={18000}
                        defaultValue={14000}
                        logarithmic
                        size="mini"
                        color="orange"
                        formatValue={(v) =>
                          v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`
                        }
                        onChange={(v) =>
                          updateSelectedPart(
                            (p) => ({
                              ...p,
                              filter: { ...p.filter, cutoff: v },
                            }),
                            true
                          )
                        }
                      />
                      <RotaryKnob
                        label="reso"
                        value={selectedPart.filter.resonance}
                        min={0.5}
                        max={18}
                        defaultValue={1.2}
                        size="mini"
                        color="mint"
                        formatValue={(v) => v.toFixed(1)}
                        onChange={(v) =>
                          updateSelectedPart(
                            (p) => ({
                              ...p,
                              filter: { ...p.filter, resonance: v },
                            }),
                            true
                          )
                        }
                      />
                      <RotaryKnob
                        label="eg int"
                        value={selectedPart.filter.egInt}
                        min={-1}
                        max={1}
                        defaultValue={0}
                        size="mini"
                        color="white"
                        formatValue={(v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                        onChange={(v) =>
                          updateSelectedPart(
                            (p) => ({
                              ...p,
                              filter: { ...p.filter, egInt: v },
                            }),
                            true
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-0.5 lg:gap-1 w-full shrink-0">
                    {(['lowpass', 'highpass', 'bandpass'] as FilterType[]).map((ft) => (
                      <button
                        key={ft}
                        type="button"
                        onClick={() =>
                          updateSelectedPart((p) => ({
                            ...p,
                            filter: { ...p.filter, type: ft },
                          }))
                        }
                        className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[8.5px] font-mono-tech ${
                          selectedPart.filter.type === ft
                            ? isLightSkin
                              ? 'text-[#d94800] font-semibold ring-1 ring-[#ff5500]'
                              : 'text-[#ff5500] ring-1 ring-[#ff5500]'
                            : 'cu-text-subtle'
                        }`}
                      >
                        {ft === 'lowpass' ? 'lp' : ft === 'highpass' ? 'hp' : 'bp'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Modulation */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l cu-divider-l px-1 lg:px-2 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase cu-text-muted leading-none shrink-0">
                    modulation
                  </span>
                  <div className="flex-1 w-full flex items-center justify-center">
                    <div className="grid grid-cols-2 gap-1.5 lg:gap-2.5 justify-items-center">
                      <RotaryKnob
                        label="speed"
                        value={selectedPart.modulation.speed}
                        min={0.5}
                        max={18}
                        defaultValue={4.5}
                        size="xxs"
                        color="mint"
                        formatValue={(v) => `${v.toFixed(1)}`}
                        onChange={(v) =>
                          updateSelectedPart(
                            (p) => ({
                              ...p,
                              modulation: { ...p.modulation, speed: v },
                            }),
                            true
                          )
                        }
                      />
                      <RotaryKnob
                        label="depth"
                        value={selectedPart.modulation.depth}
                        min={0}
                        max={1}
                        defaultValue={0}
                        size="xxs"
                        color="mint"
                        formatValue={(v) => `${Math.round(v * 100)}`}
                        onChange={(v) =>
                          updateSelectedPart(
                            (p) => ({
                              ...p,
                              modulation: { ...p.modulation, depth: v },
                            }),
                            true
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-0.5 lg:gap-1 w-full shrink-0">
                    {(['cutoff', 'pitch'] as const).map((dest) => (
                      <button
                        key={dest}
                        type="button"
                        onClick={() =>
                          updateSelectedPart((p) => ({
                            ...p,
                            modulation: { ...p.modulation, dest },
                          }))
                        }
                        className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[8.5px] font-mono-tech ${
                          selectedPart.modulation.dest === dest
                            ? isLightSkin
                              ? 'text-emerald-700 font-semibold ring-1 ring-emerald-600'
                              : 'text-emerald-400 ring-1 ring-emerald-400'
                            : 'cu-text-subtle'
                        }`}
                      >
                        {dest === 'cutoff' ? 'flt' : 'ptc'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Amp / EG + Master/Delay/Reverb Sends */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l cu-divider-l px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase cu-text-muted leading-none shrink-0">
                    amp / eg
                  </span>
                  <div className="flex-1 w-full flex items-center justify-center">
                    <div className="grid grid-cols-2 gap-x-2 lg:gap-x-3 gap-y-0.5 justify-items-center">
                      <RotaryKnob
                        label="level"
                        value={selectedPart.level}
                        min={0}
                        max={1}
                        defaultValue={0.85}
                        size="mini"
                        color="orange"
                        formatValue={(v) => `${Math.round(v * 100)}`}
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, level: v }), true)}
                      />
                      <RotaryKnob
                        label="pan"
                        value={selectedPart.pan}
                        min={-1}
                        max={1}
                        defaultValue={0}
                        size="mini"
                        color="white"
                        formatValue={(v) =>
                          Math.abs(v) < 0.05 ? 'c' : v < 0 ? `l${Math.round(-v * 50)}` : `r${Math.round(v * 50)}`
                        }
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, pan: v }), true)}
                      />
                      <RotaryKnob
                        label="attack"
                        value={selectedPart.attack}
                        min={0}
                        max={1}
                        defaultValue={0}
                        size="mini"
                        color="blue"
                        formatValue={(v) => `${Math.round(v * 100)}`}
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, attack: v }), true)}
                      />
                      <RotaryKnob
                        label="decay"
                        value={selectedPart.decay}
                        min={0.05}
                        max={1}
                        defaultValue={0.85}
                        size="mini"
                        color="blue"
                        formatValue={(v) => `${Math.round(v * 100)}`}
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, decay: v }), true)}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-0.5 lg:gap-1 w-full shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, mfxSend: !p.mfxSend }))
                      }
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.mfxSend
                          ? isLightSkin
                            ? 'text-[#d94800] font-semibold ring-1 ring-[#ff5500]'
                            : 'text-[#ff5500] ring-1 ring-[#ff5500]'
                          : 'cu-text-subtle'
                      }`}
                    >
                      mfx
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({
                          ...p,
                          delaySend: p.delaySend > 0.05 ? 0 : 0.38,
                        }))
                      }
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.delaySend > 0.05
                          ? isLightSkin
                            ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                            : 'text-sky-300 ring-1 ring-sky-400'
                          : 'cu-text-subtle'
                      }`}
                    >
                      dly
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({
                          ...p,
                          reverbSend: p.reverbSend > 0.05 ? 0 : 0.38,
                        }))
                      }
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.reverbSend > 0.05
                          ? isLightSkin
                            ? 'text-emerald-700 font-semibold ring-1 ring-emerald-600'
                            : 'text-emerald-300 ring-1 ring-emerald-400'
                          : 'cu-text-subtle'
                      }`}
                    >
                      rev
                    </button>
                  </div>
                </div>

                {/* 6. Effects */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l cu-divider-l px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase cu-text-muted leading-none shrink-0">
                    effects
                  </span>
                  <FxVisualizer
                    effects={pattern.effects}
                    isPlaying={isPlaying}
                    currentStep={currentStep}
                    ifxOn={selectedPart.ifxOn}
                    compact
                  />
                  <div className="flex-1 w-full flex items-center justify-center">
                    <div className="grid grid-cols-2 gap-1.5 lg:gap-2.5 justify-items-center">
                      <RotaryKnob
                        label={activeIfx === 'filter' ? 'cutoff' : activeIfx.slice(0, 5)}
                        value={ifxPrimaryValue}
                        min={activeIfx === 'filter' ? 80 : 0}
                        max={activeIfx === 'filter' ? 18000 : 1}
                        defaultValue={activeIfx === 'filter' ? 14000 : 0.28}
                        logarithmic={activeIfx === 'filter'}
                        size="xxs"
                        color="orange"
                        formatValue={(v) =>
                          activeIfx === 'filter'
                            ? v >= 1000
                              ? `${(v / 1000).toFixed(1)}k`
                              : `${Math.round(v)}`
                            : `${Math.round(v * 100)}%`
                        }
                        onChange={setIfxPrimary}
                      />
                      <RotaryKnob
                        label={activeIfx === 'filter' ? 'reso' : 'edit'}
                        value={ifxEditValue}
                        min={
                          activeIfx === 'delay'
                            ? 0.06
                            : activeIfx === 'reverb'
                              ? 0.3
                              : activeIfx === 'filter'
                                ? 0.5
                                : 0.2
                        }
                        max={
                          activeIfx === 'delay'
                            ? 0.65
                            : activeIfx === 'reverb'
                              ? 3.5
                              : activeIfx === 'filter'
                                ? 14
                                : 6
                        }
                        size="xxs"
                        color="mint"
                        formatValue={(v) =>
                          activeIfx === 'delay'
                            ? `${Math.round(v * 1000)}`
                            : activeIfx === 'reverb'
                              ? `${v.toFixed(1)}s`
                              : activeIfx === 'filter'
                                ? `${v.toFixed(1)}`
                                : `${v.toFixed(1)}`
                        }
                        onChange={setIfxEdit}
                      />
                    </div>
                  </div>
                  <div
                    className={`grid ${
                      activeIfx === 'filter' ? 'grid-cols-3' : 'grid-cols-2'
                    } gap-0.5 lg:gap-1 w-full shrink-0`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (ifxTypes.indexOf(activeIfx) + 1) % ifxTypes.length;
                        commitPattern((p) => ({
                          ...p,
                          effects: { ...p.effects, activeIfx: ifxTypes[nextIdx] },
                        }));
                      }}
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech truncate px-0.5 ${
                        isLightSkin ? 'text-sky-700 font-semibold' : 'text-sky-300'
                      }`}
                    >
                      {activeIfx === 'filter' ? 'hp/lp' : activeIfx.slice(0, 5)}
                    </button>
                    {activeIfx === 'filter' && (
                      <button
                        type="button"
                        onClick={() =>
                          commitPattern((p) => ({
                            ...p,
                            effects: {
                              ...p.effects,
                              masterFilter: {
                                ...p.effects.masterFilter,
                                type:
                                  p.effects.masterFilter.type === 'highpass'
                                    ? 'lowpass'
                                    : 'highpass',
                              },
                            },
                          }))
                        }
                        className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                          pattern.effects.masterFilter.type === 'highpass'
                            ? isLightSkin
                              ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                              : 'text-sky-300 ring-1 ring-sky-400'
                            : isLightSkin
                              ? 'text-[#d94800] font-semibold ring-1 ring-[#ff5500]/75'
                              : 'text-[#ff7a33] ring-1 ring-[#ff5500]/70'
                        }`}
                      >
                        {pattern.effects.masterFilter.type === 'highpass' ? 'hp' : 'lp'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, ifxOn: !p.ifxOn }))
                      }
                      className={`te-key cu-key-h rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.ifxOn
                          ? isLightSkin
                            ? 'cu-text-primary font-semibold ring-1 ring-sky-600'
                            : 'text-white ring-1 ring-sky-400'
                          : 'cu-text-subtle'
                      }`}
                    >
                      fx:{selectedPart.ifxOn ? 'on' : 'off'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Clean Single-Row Utility Bar: Mute, Prob, Undo, Redo, Load Preset, Save Preset, Save WAV */}
              <div className="grid grid-cols-7 gap-1 lg:gap-1.5 te-well rounded-lg p-1 shrink-0 w-full">
                <button
                  type="button"
                  onClick={() => handleToggleMutePart(selectedPartId)}
                  title={`Mute / Unmute ${selectedPart.name}`}
                  className={`te-key cu-util-h rounded px-1 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    selectedPart.mute
                      ? isLightSkin
                        ? 'text-rose-700 font-semibold ring-1 ring-rose-600'
                        : 'text-rose-300 ring-1 ring-rose-500/80 bg-rose-950/35'
                      : 'cu-text-primary'
                  }`}
                >
                  {selectedPart.mute ? (
                    <VolumeX
                      className={`w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0 ${
                        isLightSkin ? 'text-rose-600' : 'text-rose-400'
                      }`}
                    />
                  ) : (
                    <Volume2
                      className={`w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0 ${
                        isLightSkin ? 'text-sky-700' : 'text-sky-300/80'
                      }`}
                    />
                  )}
                  <span className="truncate">mute</span>
                </button>

                <button
                  type="button"
                  onClick={() => setProbMode((v) => !v)}
                  title="Step Probability Edit Mode (tap steps to cycle 100% / 75% / 50% / 25%)"
                  className={`te-key cu-util-h rounded px-1 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    probMode
                      ? isLightSkin
                        ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                        : 'text-sky-300 ring-1 ring-sky-400'
                      : 'cu-text-primary'
                  }`}
                >
                  <Percent
                    className={`w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0 ${
                      probMode
                        ? isLightSkin
                          ? 'text-sky-700'
                          : 'text-sky-300'
                        : 'cu-text-subtle'
                    }`}
                  />
                  <span className="truncate">prob</span>
                </button>

                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!historyMeta.canUndo}
                  title="Undo last pattern edit"
                  className={`te-key cu-util-h rounded px-1.5 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    historyMeta.canUndo
                      ? 'cu-text-primary'
                      : 'cu-text-subtle opacity-45 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0" />
                  <span className="truncate">undo</span>
                </button>

                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={!historyMeta.canRedo}
                  title="Redo pattern edit"
                  className={`te-key cu-util-h rounded px-1.5 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    historyMeta.canRedo
                      ? 'cu-text-primary'
                      : 'cu-text-subtle opacity-45 cursor-not-allowed'
                  }`}
                >
                  <RotateCw className="w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0" />
                  <span className="truncate">redo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOverlay('presets')}
                  title="Load Factory or User Preset"
                  className={`te-key cu-util-h rounded px-1.5 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    isLightSkin ? 'text-slate-800' : 'text-sky-200 hover:text-white'
                  }`}
                >
                  <FolderOpen
                    className={`w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0 ${
                      isLightSkin ? 'text-sky-700' : 'text-sky-300'
                    }`}
                  />
                  <span className="cu-hide-tablet truncate">load prst</span>
                  <span className="cu-show-tablet truncate">load preset</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenSavePreset}
                  title="Save current groove as Preset"
                  className={`te-key cu-util-h rounded px-1.5 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    presetSaveNotice
                      ? isLightSkin
                        ? 'ring-1 ring-emerald-600 text-emerald-700 font-semibold'
                        : 'ring-1 ring-emerald-400 text-emerald-300'
                      : 'cu-text-primary'
                  }`}
                >
                  <Save className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-[#ff5500] shrink-0" />
                  <span className="cu-hide-tablet truncate">
                    {presetSaveNotice ? 'saved' : 'save prst'}
                  </span>
                  <span className="cu-show-tablet truncate">
                    {presetSaveNotice ? 'saved!' : 'save preset'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExportWav}
                  disabled={exportingWav}
                  aria-label="Export sequence as clean WAV audio"
                  title="Export full sequence as seamlessly cut WAV file"
                  className={`te-key cu-util-h rounded px-1.5 flex items-center justify-center gap-1 text-[8px] lg:text-[10px] font-mono-tech transition-colors ${
                    exportSuccess
                      ? isLightSkin
                        ? 'ring-1 ring-emerald-600 text-emerald-700 font-semibold'
                        : 'ring-1 ring-emerald-400 text-emerald-300'
                      : exportingWav
                        ? 'opacity-60 text-sky-500'
                        : isLightSkin
                          ? 'text-sky-700 font-semibold'
                          : 'text-sky-300 hover:text-white'
                  }`}
                >
                  <Download className="w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0" />
                  <span className="truncate">
                    {exportingWav ? 'export...' : exportSuccess ? 'saved!' : 'save wav'}
                  </span>
                </button>
              </div>
            </div>

            {/* C. RIGHT ZONE: OLED + Transport + XY Kaoss Pad (+ Android Randomizer Strip) */}
            <div
              className={`${
                isAndroidApp ? 'col-span-4' : 'col-span-3'
              } flex flex-col justify-between gap-0.5 lg:gap-1.5 min-h-0 overflow-hidden`}
            >
              <OledDisplay
                pattern={pattern}
                selectedPart={selectedPart}
                currentStep={currentStep}
                isPlaying={isPlaying}
                customSamples={customSamples}
                compact
                onOpenPresets={() => setOverlay('presets')}
              />

              {/* Transport (Stop, Play, Tap) */}
              <div className="grid grid-cols-3 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop"
                  className="te-key cu-util-h rounded flex items-center justify-center"
                >
                  <span
                    className={`w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-[1px] ${
                      isLightSkin ? 'bg-slate-800' : 'bg-zinc-200'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Play"
                  className={`cu-util-h rounded flex items-center justify-center text-[10px] lg:text-xs font-bold transition-colors ${
                    isPlaying
                      ? 'bg-[#ff5500] text-white shadow-[0_0_12px_rgba(255,85,0,0.7)]'
                      : 'te-key cu-text-primary'
                  }`}
                >
                  ▶
                </button>
                <button
                  type="button"
                  onClick={handleTapTempo}
                  className="te-key cu-util-h rounded flex items-center justify-center text-[9px] lg:text-[10.5px] font-mono-tech cu-text-primary leading-none"
                >
                  tap
                </button>
              </div>

              {/* XY Kaoss Pad (height reduced on Android to host Randomizer thumb bar below) */}
              <div
                className={`flex-1 flex flex-col overflow-hidden ${
                  isAndroidApp ? 'min-h-[44px]' : 'min-h-0'
                }`}
              >
                <XyKaossPad
                  target={xyTarget}
                  xNorm={xyPos.x}
                  yNorm={xyPos.y}
                  hold={mfxHold}
                  gateArp={gateArp}
                  compact
                  onChange={handleXyChange}
                  onArpTick={handleArpTick}
                />
              </div>

              {/* 4 XY Mode Buttons (ARP, Scale, M.FX, Hold) */}
              <div className="grid grid-cols-4 gap-1 shrink-0">
                {[
                  { label: 'arp', active: gateArp, onClick: () => setGateArp((v) => !v) },
                  {
                    label: 'scale',
                    active: touchScale,
                    onClick: () => {
                      setTouchScale((v) => !v);
                      if (!touchScale) setMasterFxMode(false);
                    },
                  },
                  {
                    label: 'm.fx',
                    active: masterFxMode,
                    onClick: () => {
                      setMasterFxMode((v) => !v);
                      if (!masterFxMode) setTouchScale(false);
                    },
                  },
                  { label: 'hold', active: mfxHold, onClick: () => setMfxHold((v) => !v) },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={btn.onClick}
                    className={`te-key cu-xy-mode-h text-[8px] lg:text-[9.5px] rounded font-mono-tech ${
                      btn.active
                        ? isLightSkin
                          ? 'text-[#d94800] font-semibold ring-1 ring-[#ff5500]'
                          : 'text-[#ff5500] ring-1 ring-[#ff5500]'
                        : 'cu-text-subtle'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {/* Installed Android App Bottom-Right Randomizer Thumb Strip */}
              {isAndroidApp && (
                <div className="te-well rounded-lg p-1 flex flex-col gap-1 shrink-0">
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => handleRandomPattern()}
                      className="h-[24px] px-2 rounded bg-[#ff5500] hover:bg-[#ff661a] text-white font-semibold text-[9.5px] lowercase flex items-center justify-center gap-1 active:scale-95 transition-transform whitespace-nowrap"
                    >
                      <Dices className="w-3 h-3 shrink-0" />
                      <span>random</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOverlay('styles')}
                      className="te-key h-[24px] px-2 rounded text-[9px] font-mono-tech cu-text-primary whitespace-nowrap truncate"
                    >
                      {activeStyleLabel}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <div className="flex-1 flex items-center gap-1 px-1.5 h-[24px] rounded te-oled min-w-0">
                      <span className="text-[8.5px] font-mono-tech text-sky-200/80 shrink-0">
                        steps
                      </span>
                      <input
                        type="range"
                        aria-label="Loop step count up to 64"
                        min={1}
                        max={MAX_STEPS}
                        value={pattern.stepCount}
                        onChange={(e) =>
                          commitPattern(
                            (p) => updatePatternStepCount(p, Number(e.target.value)),
                            true
                          )
                        }
                        className="flex-1 min-w-0 accent-[#ff5500] cursor-pointer"
                        style={{ touchAction: 'none' }}
                      />
                      <span className="text-[9.5px] font-mono-tech font-bold text-white w-5 text-right shrink-0">
                        {pattern.stepCount}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRandomizeSamples((v) => !v)}
                      className={`te-key h-[24px] px-2 rounded text-[9px] font-mono-tech whitespace-nowrap shrink-0 ${
                        randomizeSamples
                          ? isLightSkin
                            ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                            : 'text-sky-300 ring-1 ring-sky-400'
                          : 'cu-text-subtle'
                      }`}
                    >
                      rnd kit
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

            {/* D. BOTTOM CENTERED SEQUENCER: 8 INSTRUMENT-PADS + 16 HORIZONTAL STEP-LEDS */}
            <div className="shrink-0 w-full">
              <StepSequencer
                parts={pattern.parts}
                stepCount={pattern.stepCount}
                currentStep={currentStep}
                isPlaying={isPlaying}
                selectedPartId={selectedPartId}
                customSamples={customSamples}
                skin={skin}
                probMode={probMode}
                onSelectPart={setSelectedPartId}
                onTriggerPart={handleTriggerPart}
                onToggleStep={handleToggleStep}
                onCycleStepProbability={handleCycleStepProbability}
                onToggleMute={handleToggleMutePart}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
