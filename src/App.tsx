import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, Download, Upload, X } from 'lucide-react';
import { audioEngine } from './audio/engine';
import {
  createDefaultParts,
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
  PadMode,
  PatternState,
  RandomStyle,
  SampleDef,
  XyPadTarget,
} from './audio/types';
import { FxVisualizer } from './components/FxVisualizer';
import { LoopFxRack } from './components/LoopFxRack';
import { OledDisplay } from './components/OledDisplay';
import { RotaryKnob } from './components/RotaryKnob';
import { StepSequencer } from './components/StepSequencer';
import { XyKaossPad } from './components/XyKaossPad';

const STORAGE_KEY = 'cudrumz_saved_pattern_v1';

function clonePattern(p: PatternState): PatternState {
  return JSON.parse(JSON.stringify(p)) as PatternState;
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [customSamples, setCustomSamples] = useState<SampleDef[]>([]);
  const [flashingPads, setFlashingPads] = useState<Record<number, number>>({});
  const [padMode, setPadMode] = useState<PadMode>('sequencer');
  const [shiftHeld, setShiftHeld] = useState(false);

  // In-chassis picker overlays (prevents mobile Chrome dropdown/selection toolbars)
  const [overlay, setOverlay] = useState<'none' | 'samples' | 'styles' | 'presets'>('none');

  // Randomizer controls (always 16 steps, swaps samples by default)
  const [randomStyle, setRandomStyle] = useState<RandomStyle>('smart');
  const [randomizeSamples, setRandomizeSamples] = useState<boolean>(true);

  // XY Touch Pad & 4 Mode Buttons
  const [gateArp, setGateArp] = useState(false);
  const [touchScale, setTouchScale] = useState(false);
  const [masterFxMode, setMasterFxMode] = useState(false);
  const [mfxHold, setMfxHold] = useState(true);
  const [xyPos, setXyPos] = useState<{ x: number; y: number }>({ x: 0.72, y: 0.25 });

  const [writeNotice, setWriteNotice] = useState(false);
  const [exportingWav, setExportingWav] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [loopFx, setLoopFx] = useState<LoopFxState>({
    bitcrusher: false,
    stutter: 'none',
    speed: 'normal',
    tapeStop: false,
    flanger: false,
    reverb: false,
  });
  const tapTimesRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      : loopFx.bitcrusher
        ? 'loopBitcrusher'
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

  const flashPad = useCallback((partId: number) => {
    const stamp = Date.now();
    setFlashingPads((prev) => ({ ...prev, [partId]: stamp }));
    window.setTimeout(() => {
      setFlashingPads((prev) => {
        if (prev[partId] !== stamp) return prev;
        const copy = { ...prev };
        delete copy[partId];
        return copy;
      });
    }, 130);
  }, []);

  const updateSelectedPart = useCallback(
    (updater: (part: DrumPart) => DrumPart) => {
      setPattern((prev) => ({
        ...prev,
        parts: prev.parts.map((p) => (p.id === selectedPartId ? updater(p) : p)),
      }));
    },
    [selectedPartId]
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

  const handleTriggerPart = useCallback(
    async (partId: number, pitchOffset = 0, chord = false) => {
      await audioEngine.ensureInitialized(patternRef.current.effects);
      const part = patternRef.current.parts[partId];
      if (!part) return;

      if (chord) {
        audioEngine.triggerPart(part, undefined, true, pitchOffset);
        audioEngine.triggerPart(part, undefined, false, pitchOffset + 3);
        audioEngine.triggerPart(part, undefined, false, pitchOffset + 7);
      } else {
        audioEngine.triggerPart(part, undefined, true, pitchOffset);
      }
      flashPad(partId);
    },
    [flashPad]
  );

  const handleRandomPattern = useCallback(
    async (overrideStyle?: RandomStyle) => {
      await audioEngine.ensureInitialized(patternRef.current.effects);
      setPattern((prev) =>
        generateRandomPattern(prev, {
          style: overrideStyle ?? randomStyle,
          randomizeSamples,
        })
      );
    },
    [randomStyle, randomizeSamples]
  );

  const handleRandomPart = useCallback(async () => {
    await audioEngine.ensureInitialized(patternRef.current.effects);
    setPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) =>
        p.id === selectedPartId
          ? { ...p, steps: generateRandomPartSteps(p.id, prev.stepCount) }
          : p
      ),
    }));
  }, [selectedPartId]);

  const handlePartErase = () => {
    if (shiftHeld) {
      setPattern((prev) => ({
        ...prev,
        name: 'init pattern',
        parts: createDefaultParts().map((def, i) => ({
          ...prev.parts[i],
          steps: def.steps,
        })),
      }));
    } else {
      updateSelectedPart((p) => ({
        ...p,
        steps: p.steps.map(() => ({ active: false, accent: false })),
      }));
    }
  };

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
      setPattern((prev) => ({ ...prev, bpm }));
    }
  };

  const handleWrite = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pattern));
      setWriteNotice(true);
      window.setTimeout(() => setWriteNotice(false), 1200);
    } catch {
      // ignore
    }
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
      if (loopFxRef.current.bitcrusher || loopFxRef.current.flanger || loopFxRef.current.reverb) {
        audioEngine.setLoopFxXy(x, y);
        void audioEngine.ensureInitialized(patternRef.current.effects);
        return;
      }
      await audioEngine.ensureInitialized(patternRef.current.effects);

      if (touchScale) {
        const noteIdx = Math.min(SCALE_SEMITONES.length - 1, Math.floor(x * SCALE_SEMITONES.length));
        const semi = SCALE_SEMITONES[noteIdx];
        const cutoff = 180 * Math.pow(16000 / 180, y);
        updateSelectedPart((p) => ({
          ...p,
          filter: { ...p.filter, cutoff },
        }));
        if (isDown) {
          audioEngine.triggerPart(patternRef.current.parts[selectedPartId], undefined, true, semi);
        }
      } else if (masterFxMode) {
        const cutoff = 90 * Math.pow(18000 / 90, x);
        const resonance = 0.6 + y * 13;
        setPattern((prev) => ({
          ...prev,
          effects: {
            ...prev.effects,
            masterFilter: { ...prev.effects.masterFilter, cutoff, resonance },
          },
        }));
      } else if (patternRef.current.effects.activeIfx === 'delay') {
        const time = 0.06 + x * 0.54;
        const feedback = y * 0.82;
        setPattern((prev) => ({
          ...prev,
          effects: {
            ...prev.effects,
            delay: { ...prev.effects.delay, enabled: true, time, feedback },
          },
        }));
      } else {
        const cutoff = 90 * Math.pow(18000 / 90, x);
        const resonance = 0.6 + y * 15;
        updateSelectedPart((p) => ({
          ...p,
          filter: { ...p.filter, cutoff, resonance },
        }));
      }
    },
    [touchScale, masterFxMode, selectedPartId, updateSelectedPart]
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
    const idx = FACTORY_PRESETS.findIndex((p) => p.id === pattern.id);
    const cur = idx === -1 ? 0 : idx;
    const next = (cur + dir + FACTORY_PRESETS.length) % FACTORY_PRESETS.length;
    setPattern(clonePattern(FACTORY_PRESETS[next]));
  };

  const ifxTypes: InsertFxType[] = ['delay', 'reverb', 'bitcrush', 'chorus'];
  const activeIfx = pattern.effects.activeIfx;

  const ifxMixValue =
    activeIfx === 'delay'
      ? pattern.effects.delay.mix
      : activeIfx === 'reverb'
        ? pattern.effects.reverb.mix
        : activeIfx === 'bitcrush'
          ? pattern.effects.bitcrush.amount
          : pattern.effects.chorus.mix;

  const ifxEditValue =
    activeIfx === 'delay'
      ? pattern.effects.delay.time
      : activeIfx === 'reverb'
        ? pattern.effects.reverb.decay
        : activeIfx === 'bitcrush'
          ? pattern.effects.bitcrush.drive
          : pattern.effects.chorus.rate;

  const setIfxMix = (v: number) => {
    setPattern((prev) => {
      const fx = { ...prev.effects };
      if (activeIfx === 'delay') fx.delay = { ...fx.delay, enabled: true, mix: v };
      else if (activeIfx === 'reverb') fx.reverb = { ...fx.reverb, enabled: true, mix: v };
      else if (activeIfx === 'bitcrush') fx.bitcrush = { ...fx.bitcrush, enabled: v > 0.02, amount: v };
      else fx.chorus = { ...fx.chorus, enabled: v > 0.02, mix: v };
      return { ...prev, effects: fx };
    });
  };

  const setIfxEdit = (v: number) => {
    setPattern((prev) => {
      const fx = { ...prev.effects };
      if (activeIfx === 'delay') fx.delay = { ...fx.delay, time: v };
      else if (activeIfx === 'reverb') fx.reverb = { ...fx.reverb, decay: v };
      else if (activeIfx === 'bitcrush') fx.bitcrush = { ...fx.bitcrush, drive: v };
      else fx.chorus = { ...fx.chorus, rate: v };
      return { ...prev, effects: fx };
    });
  };

  const handleToggleStep = (partId: number, stepIndex: number, accentMode?: boolean) => {
    setPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => {
        if (p.id !== partId) return p;
        const nextSteps = [...p.steps];
        const cur = nextSteps[stepIndex];
        if (accentMode) {
          nextSteps[stepIndex] = { active: true, accent: !cur.accent };
        } else {
          nextSteps[stepIndex] = {
            active: !cur.active,
            accent: cur.active ? false : cur.accent,
          };
        }
        return { ...p, steps: nextSteps };
      }),
    }));
  };

  const handleToggleMutePart = (partId: number) => {
    setPattern((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === partId ? { ...p, mute: !p.mute } : p)),
    }));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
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
  }, [handleTogglePlay, handleRandomPattern, handleTriggerPart]);

  const activeStyleLabel =
    RANDOM_STYLE_OPTIONS.find((o) => o.id === randomStyle)?.label ?? 'smart mix';

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 bg-[#0b121d] text-zinc-100 flex items-center justify-center overflow-hidden select-none"
    >
      <div className={`cudrumz-stage${isAndroidApp ? ' is-android-app' : ''}`}>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleUploadSample}
          className="hidden"
        />

        {/* CUDRUMZ BRUSHED METALLIC BLUE HARDWARE UNIT (WIDESCREEN ONLY) */}
        <main
          onContextMenu={(e) => e.preventDefault()}
          className="relative w-full max-w-[1280px] h-full lg:max-h-[780px] te-chassis rounded-xl lg:rounded-2xl p-1 lg:p-3.5 flex flex-col justify-between gap-1 lg:gap-2.5 overflow-hidden select-none"
        >
          {/* Subtle Machined Corner Chassis Screws */}
          <span aria-hidden="true" className="hidden lg:block te-screw absolute top-2 left-2 w-2 h-2 rounded-full pointer-events-none opacity-80" />
          <span aria-hidden="true" className="hidden lg:block te-screw absolute top-2 right-2 w-2 h-2 rounded-full pointer-events-none opacity-80" />
          <span aria-hidden="true" className="hidden lg:block te-screw absolute bottom-2 left-2 w-2 h-2 rounded-full pointer-events-none opacity-80" />
          <span aria-hidden="true" className="hidden lg:block te-screw absolute bottom-2 right-2 w-2 h-2 rounded-full pointer-events-none opacity-80" />

          {/* IN-CHASSIS PICKER OVERLAY */}
          {overlay !== 'none' && (
            <div className="absolute inset-0 z-30 bg-[#09101a]/95 backdrop-blur-sm p-2.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between border-b border-sky-200/15 pb-1.5 shrink-0">
                <span className="text-xs font-mono-tech uppercase tracking-wider text-sky-100">
                  {overlay === 'styles'
                    ? 'select random style'
                    : overlay === 'presets'
                      ? `preset bank (${FACTORY_PRESETS.length})`
                      : `part ${selectedPart.id + 1} · sample bank (${allSamples.length})`}
                </span>
                <div className="flex items-center gap-2">
                  {overlay === 'samples' && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="te-key px-2.5 py-1 rounded text-[10px] font-mono-tech text-sky-300 flex items-center gap-1"
                    >
                      <Upload className="w-3 h-3" />
                      <span>load audio</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOverlay('none')}
                    aria-label="Close"
                    className="te-key w-7 h-7 rounded flex items-center justify-center text-zinc-300 hover:text-white"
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
                          ? 'ring-1 ring-[#ff5500] text-white bg-[#2c2522]'
                          : 'text-zinc-200 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {randomStyle === opt.id && (
                        <span className="w-2 h-2 rounded-full bg-[#ff5500] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              ) : overlay === 'presets' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2 my-auto overflow-y-auto">
                  {FACTORY_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setPattern(clonePattern(preset));
                        setOverlay('none');
                      }}
                      className={`te-key h-11 rounded-lg px-2.5 text-left flex flex-col justify-center transition-colors ${
                        pattern.id === preset.id
                          ? 'ring-1 ring-sky-400 bg-[#1d2e47] text-white'
                          : 'text-zinc-200 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span className="text-[10.5px] font-medium truncate">{preset.name}</span>
                        {pattern.id === preset.id && (
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                        )}
                      </div>
                      <span className="text-[8.5px] font-mono-tech text-sky-200/70">
                        {preset.bpm} bpm · {preset.stepCount} st
                      </span>
                    </button>
                  ))}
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
                          ? 'ring-1 ring-[#ff5500] bg-[#2a2320]'
                          : 'hover:bg-[#243143]'
                      }`}
                    >
                      <span className="text-[10.5px] font-medium text-white truncate">{s.name}</span>
                      <span className="text-[8.5px] font-mono-tech text-sky-200/70">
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
          <div className="flex flex-col justify-between gap-1 lg:gap-2 h-full min-h-0 overflow-hidden">
            {/* A. TOP HEADER & PATTERN BAR */}
            <header className="flex items-center justify-between gap-1.5 lg:gap-3 border-b border-sky-200/15 pb-0.5 lg:pb-1.5 shrink-0">
              <div className="flex items-center gap-2 lg:gap-4 shrink-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPlaying
                        ? 'bg-[#ff5500] shadow-[0_0_8px_#ff5500]'
                        : 'bg-sky-300/40'
                    }`}
                  />
                  <h1 className="text-sm lg:text-lg font-bold tracking-tight text-white lowercase">
                    cudrumz
                  </h1>
                </div>

                <div
                  className={`flex items-center ${
                    isAndroidApp ? 'gap-3 pl-3' : 'gap-2 lg:gap-3 pl-2 lg:pl-3'
                  } border-l border-sky-200/15 shrink-0`}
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
                      setPattern((p) => ({
                        ...p,
                        effects: { ...p.effects, masterVolume: v },
                      }))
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
                    onChange={(v) => setPattern((p) => ({ ...p, swing: v }))}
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
                    onChange={(v) => setPattern((p) => ({ ...p, bpm: Math.round(v) }))}
                  />
                </div>
              </div>

              {/* Teenage Engineering-style Machined Speaker Grille */}
              <div
                aria-hidden="true"
                className={`flex-1 flex items-center ${
                  isAndroidApp ? 'justify-end pr-1' : 'justify-center px-1'
                } min-w-0`}
              >
                <div className="te-well rounded-full px-2.5 py-1 flex items-center justify-center border border-sky-200/10 max-w-full overflow-hidden">
                  <svg
                    viewBox="0 0 112 18"
                    className="w-[68px] sm:w-[96px] lg:w-[132px] h-[11px] lg:h-[15px] shrink-0"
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
                            <circle cx={cx} cy={cy + 0.35} r={r} fill="rgba(186,218,255,0.14)" />
                            <circle cx={cx} cy={cy} r={r} fill="#04070d" />
                          </g>
                        );
                      })
                    )}
                  </svg>
                </div>
              </div>

              {/* Pattern & Randomizer Strip (Browser Header; on Android moved below XY Pad) */}
              {!isAndroidApp && (
                <div className="flex items-center gap-1 lg:gap-1.5 te-well px-1.5 lg:px-2.5 py-0.5 lg:py-1 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRandomPattern()}
                    className="px-2 lg:px-2.5 py-1 rounded bg-[#ff5500] hover:bg-[#ff661a] text-white font-semibold text-[9.5px] lg:text-[11px] lowercase flex items-center gap-1 active:scale-95 transition-transform whitespace-nowrap"
                  >
                    <Dices className="w-3 h-3 shrink-0" />
                    <span className="xl:hidden">random</span>
                    <span className="hidden xl:inline">random pattern</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOverlay('styles')}
                    className="te-key px-1.5 lg:px-2.5 py-1 rounded text-[9px] lg:text-[10.5px] font-mono-tech text-sky-100 hover:text-white whitespace-nowrap max-w-[92px] lg:max-w-[140px] truncate"
                  >
                    {activeStyleLabel}
                  </button>

                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0a111c] border border-sky-200/15">
                    <span className="text-[8.5px] lg:text-[10px] font-mono-tech text-sky-200/70">
                      steps
                    </span>
                    <input
                      type="range"
                      aria-label="Loop step count up to 64"
                      min={1}
                      max={MAX_STEPS}
                      value={pattern.stepCount}
                      onChange={(e) =>
                        setPattern((p) => updatePatternStepCount(p, Number(e.target.value)))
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
                      randomizeSamples ? 'text-sky-300 ring-1 ring-sky-400' : 'text-zinc-400'
                    }`}
                  >
                    rnd kit
                  </button>
                </div>
              )}
          </header>

          {/* B + C. MAIN WORKSPACE: LEFT (LOOP FX + 6-MODULE RACK + 2x7 PADS) | RIGHT (OLED + TRANSPORT + XY PAD) */}
          <div className="grid grid-cols-12 grid-rows-[minmax(0,1fr)] gap-1 lg:gap-3 flex-1 min-h-0 items-stretch overflow-hidden">

            {/* B. LEFT ZONE: Live Loop FX + Halved 6-Module Encoder & Effect Rack + 14 Funktionspads (2x7) */}
            <div
              className={`${
                isAndroidApp ? 'col-span-8' : 'col-span-9'
              } flex flex-col justify-between gap-0.5 lg:gap-1.5 min-h-0 overflow-hidden`}
            >
              {/* Live Pattern Loop Performance FX */}
              <LoopFxRack
                loopFx={loopFx}
                isPlaying={isPlaying}
                onChange={(updater) => {
                  void audioEngine.ensureInitialized(patternRef.current.effects);
                  audioEngine.setLoopFxXy(xyPos.x, xyPos.y);
                  setLoopFx(updater);
                }}
                onReset={() =>
                  setLoopFx({
                    bitcrusher: false,
                    stutter: 'none',
                    speed: 'normal',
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
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase text-sky-200/80 leading-none shrink-0">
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
                      className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[8px] lg:text-[9.5px] font-mono-tech text-zinc-200"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={() => cyclePreset(1)}
                      className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[8px] lg:text-[9.5px] font-mono-tech text-zinc-200"
                    >
                      &gt;
                    </button>
                    <button
                      type="button"
                      onClick={handleRandomPart}
                      className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech text-amber-300 truncate px-0.5"
                    >
                      rnd pt
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech text-sky-300 truncate px-0.5"
                    >
                      load
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftHeld((s) => !s)}
                      className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech truncate px-0.5 ${
                        shiftHeld ? 'ring-1 ring-amber-400 text-amber-300' : 'text-zinc-300'
                      }`}
                    >
                      shift
                    </button>
                    <button
                      type="button"
                      onClick={handleWrite}
                      className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech truncate px-0.5 ${
                        writeNotice ? 'ring-1 ring-emerald-400 text-emerald-400' : 'text-zinc-300'
                      }`}
                    >
                      {writeNotice ? 'ok' : 'save'}
                    </button>
                  </div>
                </div>

                {/* 2. Oscillator */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l border-sky-200/10 px-1 lg:px-2 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase text-sky-200/80 leading-none shrink-0">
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
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, pitch: v }))}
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
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, drive: v }))}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-0.5 w-full shrink-0">
                    <button
                      type="button"
                      onClick={() => setOverlay('samples')}
                      className="te-key w-full h-[15px] lg:h-[19px] px-1 rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[9px] font-mono-tech text-sky-300 truncate"
                    >
                      {currentSample?.shortName ?? 'sample'}
                    </button>
                    <div className="grid grid-cols-2 gap-0.5 lg:gap-1 w-full">
                      <button
                        type="button"
                        onClick={() => cycleSample(-1)}
                        className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[9px] font-mono-tech text-zinc-300"
                      >
                        prev
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleSample(1)}
                        className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[9px] font-mono-tech text-zinc-300"
                      >
                        next
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. Filter */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l border-sky-200/10 px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase text-sky-200/80 leading-none shrink-0">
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
                          updateSelectedPart((p) => ({
                            ...p,
                            filter: { ...p.filter, cutoff: v },
                          }))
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
                          updateSelectedPart((p) => ({
                            ...p,
                            filter: { ...p.filter, resonance: v },
                          }))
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
                          updateSelectedPart((p) => ({
                            ...p,
                            filter: { ...p.filter, egInt: v },
                          }))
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
                        className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[8.5px] font-mono-tech ${
                          selectedPart.filter.type === ft
                            ? 'text-[#ff5500] ring-1 ring-[#ff5500]'
                            : 'text-zinc-400'
                        }`}
                      >
                        {ft === 'lowpass' ? 'lp' : ft === 'highpass' ? 'hp' : 'bp'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Modulation */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l border-sky-200/10 px-1 lg:px-2 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase text-sky-200/80 leading-none shrink-0">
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
                          updateSelectedPart((p) => ({
                            ...p,
                            modulation: { ...p.modulation, speed: v },
                          }))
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
                          updateSelectedPart((p) => ({
                            ...p,
                            modulation: { ...p.modulation, depth: v },
                          }))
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
                        className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[8.5px] font-mono-tech ${
                          selectedPart.modulation.dest === dest
                            ? 'text-emerald-400 ring-1 ring-emerald-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {dest === 'cutoff' ? 'flt' : 'ptc'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Amp / EG + Master/Delay/Reverb Sends */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l border-sky-200/10 px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase text-sky-200/80 leading-none shrink-0">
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
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, level: v }))}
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
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, pan: v }))}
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
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, attack: v }))}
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
                        onChange={(v) => updateSelectedPart((p) => ({ ...p, decay: v }))}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-0.5 lg:gap-1 w-full shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, mfxSend: !p.mfxSend }))
                      }
                      className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.mfxSend ? 'text-[#ff5500] ring-1 ring-[#ff5500]' : 'text-zinc-400'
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
                      className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.delaySend > 0.05
                          ? 'text-sky-300 ring-1 ring-sky-400'
                          : 'text-zinc-400'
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
                      className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.reverbSend > 0.05
                          ? 'text-emerald-300 ring-1 ring-emerald-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      rev
                    </button>
                  </div>
                </div>

                {/* 6. Effects */}
                <div className="flex flex-col items-center justify-between gap-0.5 border-l border-sky-200/10 px-1 lg:px-1.5 min-h-0">
                  <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase text-sky-200/80 leading-none shrink-0">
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
                        label={activeIfx.slice(0, 5)}
                        value={ifxMixValue}
                        min={0}
                        max={1}
                        defaultValue={0.28}
                        size="xxs"
                        color="orange"
                        formatValue={(v) => `${Math.round(v * 100)}%`}
                        onChange={setIfxMix}
                      />
                      <RotaryKnob
                        label="edit"
                        value={ifxEditValue}
                        min={activeIfx === 'delay' ? 0.06 : activeIfx === 'reverb' ? 0.3 : activeIfx === 'chorus' ? 0.2 : 0}
                        max={activeIfx === 'delay' ? 0.65 : activeIfx === 'reverb' ? 3.5 : activeIfx === 'chorus' ? 6 : 1}
                        size="xxs"
                        color="mint"
                        formatValue={(v) =>
                          activeIfx === 'delay'
                            ? `${Math.round(v * 1000)}`
                            : activeIfx === 'reverb'
                              ? `${v.toFixed(1)}s`
                              : activeIfx === 'chorus'
                                ? `${v.toFixed(1)}`
                                : `${Math.round(v * 100)}`
                        }
                        onChange={setIfxEdit}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-0.5 lg:gap-1 w-full shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (ifxTypes.indexOf(activeIfx) + 1) % ifxTypes.length;
                        setPattern((p) => ({
                          ...p,
                          effects: { ...p.effects, activeIfx: ifxTypes[nextIdx] },
                        }));
                      }}
                      className="te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[8.5px] font-mono-tech text-sky-300 truncate px-0.5"
                    >
                      {activeIfx.slice(0, 5)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, ifxOn: !p.ifxOn }))
                      }
                      className={`te-key h-[15px] lg:h-[19px] rounded flex items-center justify-center leading-none text-[7.5px] lg:text-[8.5px] font-mono-tech ${
                        selectedPart.ifxOn ? 'text-white ring-1 ring-sky-400' : 'text-zinc-400'
                      }`}
                    >
                      fx:{selectedPart.ifxOn ? 'on' : 'off'}
                    </button>
                  </div>
                </div>
              </div>

              {/* 14 Funktionspads: 2 Centered Rows of 7 */}
              <div className="flex flex-col gap-0.5 lg:gap-1 shrink-0 w-full">
                {/* Row 1 (7 Pads): Part <, Part >, Mute, Erase, Trigger, Sequencer, Keyboard */}
                <div className="grid grid-cols-7 gap-0.5 lg:gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedPartId((id) => (id + 7) % 8)}
                    className="te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech text-zinc-200 truncate px-1"
                  >
                    &lt; part
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPartId((id) => (id + 1) % 8)}
                    className="te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech text-zinc-200 truncate px-1"
                  >
                    part &gt;
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedPart((p) => ({ ...p, mute: !p.mute }))
                    }
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      selectedPart.mute ? 'text-rose-400 ring-1 ring-rose-500' : 'text-zinc-200'
                    }`}
                  >
                    mute
                  </button>
                  <button
                    type="button"
                    onClick={handlePartErase}
                    className="te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech text-zinc-200 hover:text-rose-300 truncate px-1"
                  >
                    {shiftHeld ? 'erase*' : 'erase'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPadMode('trigger')}
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      padMode === 'trigger' ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    trigger
                  </button>
                  <button
                    type="button"
                    onClick={() => setPadMode('sequencer')}
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      padMode === 'sequencer' ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    seq
                  </button>
                  <button
                    type="button"
                    onClick={() => setPadMode('keyboard')}
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      padMode === 'keyboard' ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    key
                  </button>
                </div>

                {/* Row 2 (7 Pads): Chord, Step Jump, Patterns, Pattern 1, Pattern 2, Pattern 3, Pattern 4 */}
                <div className="grid grid-cols-7 gap-0.5 lg:gap-1">
                  <button
                    type="button"
                    onClick={() => setPadMode('chord')}
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      padMode === 'chord' ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    chord
                  </button>
                  <button
                    type="button"
                    onClick={() => setPadMode('stepJump')}
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      padMode === 'stepJump' ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    step jmp
                  </button>
                  <button
                    type="button"
                    onClick={() => setPadMode('patternSet')}
                    className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech truncate px-1 ${
                      padMode === 'patternSet' ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    patterns
                  </button>
                  {[0, 1, 2, 3].map((presetIdx) => {
                    const preset = FACTORY_PRESETS[presetIdx];
                    const isActivePreset = pattern.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setPattern(clonePattern(preset))}
                        title={preset.name}
                        className={`te-key h-[19px] lg:h-7 rounded text-[8px] lg:text-[10px] font-mono-tech flex items-center justify-center gap-1 px-1 ${
                          isActivePreset
                            ? 'text-white ring-1 ring-sky-400 bg-[#1d2e47]'
                            : 'text-sky-200/80 hover:text-white'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isActivePreset ? 'bg-sky-400 shadow-[0_0_6px_#38bdf8]' : 'bg-zinc-600'
                          }`}
                        />
                        <span>pat {presetIdx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* C. RIGHT ZONE: OLED + Transport + WAV Export + XY Kaoss Pad (+ Android Randomizer Strip) */}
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

              {/* Transport (Stop, Play, Tap, WAV Sequence Export) */}
              <div className="grid grid-cols-4 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop"
                  className={`te-key ${
                    isAndroidApp ? 'h-[24px]' : 'h-[22px] lg:h-8'
                  } rounded flex items-center justify-center`}
                >
                  <span className="w-2 h-2 lg:w-2.5 lg:h-2.5 bg-zinc-200 rounded-[1px]" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Play"
                  className={`${
                    isAndroidApp ? 'h-[24px]' : 'h-[22px] lg:h-8'
                  } rounded flex items-center justify-center text-[10px] lg:text-xs font-bold transition-colors ${
                    isPlaying
                      ? 'bg-[#ff5500] text-white shadow-[0_0_12px_rgba(255,85,0,0.7)]'
                      : 'te-key text-zinc-100'
                  }`}
                >
                  ▶
                </button>
                <button
                  type="button"
                  onClick={handleTapTempo}
                  className={`te-key ${
                    isAndroidApp ? 'h-[24px]' : 'h-[22px] lg:h-8'
                  } rounded flex items-center justify-center text-[9px] lg:text-[10.5px] font-mono-tech text-zinc-200 leading-none`}
                >
                  tap
                </button>
                <button
                  type="button"
                  onClick={handleExportWav}
                  disabled={exportingWav}
                  aria-label="Export sequence as clean WAV audio"
                  title="Export full sequence as seamlessly cut WAV file"
                  className={`te-key ${
                    isAndroidApp ? 'h-[24px]' : 'h-[22px] lg:h-8'
                  } rounded flex items-center justify-center gap-0.5 text-[8.5px] lg:text-[10px] font-mono-tech leading-none transition-colors ${
                    exportSuccess
                      ? 'ring-1 ring-emerald-400 text-emerald-300'
                      : exportingWav
                        ? 'opacity-60 text-sky-300'
                        : 'text-sky-300 hover:text-white'
                  }`}
                >
                  <Download className="w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0" />
                  <span>{exportingWav ? '...' : exportSuccess ? 'ok!' : 'wav'}</span>
                </button>
              </div>

              {/* XY Kaoss Pad (height reduced on Android to host Randomizer thumb bar below) */}
              <div
                className={`flex-1 flex flex-col overflow-hidden ${
                  isAndroidApp ? 'min-h-[46px]' : 'min-h-0'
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
                    className={`te-key ${
                      isAndroidApp ? 'h-[20px] text-[8.5px]' : 'h-[18px] lg:h-6 text-[8px] lg:text-[9.5px]'
                    } rounded font-mono-tech ${
                      btn.active ? 'text-[#ff5500] ring-1 ring-[#ff5500]' : 'text-zinc-300'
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
                      className="te-key h-[24px] px-2 rounded text-[9px] font-mono-tech text-sky-100 hover:text-white whitespace-nowrap truncate"
                    >
                      {activeStyleLabel}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <div className="flex-1 flex items-center gap-1 px-1.5 h-[24px] rounded bg-[#0a111c] border border-sky-200/15 min-w-0">
                      <span className="text-[8.5px] font-mono-tech text-sky-200/75 shrink-0">
                        steps
                      </span>
                      <input
                        type="range"
                        aria-label="Loop step count up to 64"
                        min={1}
                        max={MAX_STEPS}
                        value={pattern.stepCount}
                        onChange={(e) =>
                          setPattern((p) => updatePatternStepCount(p, Number(e.target.value)))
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
                        randomizeSamples ? 'text-sky-300 ring-1 ring-sky-400' : 'text-zinc-400'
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
                padMode={padMode}
                customSamples={customSamples}
                flashingPads={flashingPads}
                activePresetId={pattern.id}
                horizontalSteps
                onSelectPart={setSelectedPartId}
                onTriggerPart={handleTriggerPart}
                onToggleStep={handleToggleStep}
                onJumpStep={(stepIndex) => audioEngine.jumpToStep(stepIndex)}
                onLoadPreset={(presetIdx) => setPattern(clonePattern(FACTORY_PRESETS[presetIdx]))}
                onQuickRandomStyle={(style) => handleRandomPattern(style)}
                onToggleMute={handleToggleMutePart}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
