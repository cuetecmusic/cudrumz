import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, Upload, X } from 'lucide-react';
import { audioEngine } from './audio/engine';
import {
  createDefaultParts,
  FACTORY_PRESETS,
  generateRandomPartSteps,
  generateRandomPattern,
} from './audio/randomizer';
import { BUILTIN_SAMPLES } from './audio/sampleBank';
import {
  DrumPart,
  FilterType,
  InsertFxType,
  PadMode,
  PatternState,
  RandomStyle,
  SampleDef,
  XyPadTarget,
} from './audio/types';
import { FxVisualizer } from './components/FxVisualizer';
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

type MobilePanel = 'oscFlt' | 'modAmp' | 'ifxRnd' | 'xyPad';

export default function App() {
  const [pattern, setPattern] = useState<PatternState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as PatternState;
    } catch {
      // Ignore storage parse failure
    }
    return clonePattern(FACTORY_PRESETS[0]);
  });

  const [selectedPartId, setSelectedPartId] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [customSamples, setCustomSamples] = useState<SampleDef[]>([]);
  const [flashingPads, setFlashingPads] = useState<Record<number, number>>({});
  const [padMode, setPadMode] = useState<PadMode>('sequencer');
  const [shiftHeld, setShiftHeld] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('oscFlt');

  // Custom hardware overlays (avoid native Chrome dropdowns/toolbars)
  const [overlay, setOverlay] = useState<'none' | 'samples' | 'styles'>('none');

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
  const tapTimesRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const patternRef = useRef(pattern);
  const currentStepRef = useRef(currentStep);
  const isPlayingRef = useRef(isPlaying);
  const isRecordingRef = useRef(isRecording);

  patternRef.current = pattern;
  currentStepRef.current = currentStep;
  isPlayingRef.current = isPlaying;
  isRecordingRef.current = isRecording;

  useEffect(() => {
    audioEngine.setPatternRef(pattern);
  }, [pattern]);

  const selectedPart = pattern.parts[selectedPartId] ?? pattern.parts[0];
  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const currentSample = allSamples.find((s) => s.id === selectedPart.sampleId);

  const xyTarget: XyPadTarget = touchScale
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
    setIsRecording(false);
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

      if (isPlayingRef.current && isRecordingRef.current && currentStepRef.current >= 0) {
        const recStep = currentStepRef.current % patternRef.current.stepCount;
        setPattern((prev) => ({
          ...prev,
          parts: prev.parts.map((p) => {
            if (p.id !== partId) return p;
            const nextSteps = [...p.steps];
            nextSteps[recStep] = { active: true, accent: false };
            return { ...p, pitch: pitchOffset !== 0 ? pitchOffset : p.pitch, steps: nextSteps };
          }),
        }));
      }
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

  const currentBarQuarter = isPlaying && currentStep >= 0 ? Math.floor(currentStep / 4) : 0;
  const activeStyleLabel =
    RANDOM_STYLE_OPTIONS.find((o) => o.id === randomStyle)?.label ?? 'smart mix';

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="h-[100dvh] lg:h-auto lg:min-h-screen bg-[#0e1013] text-zinc-100 p-1.5 sm:p-3 lg:py-4 lg:px-5 flex flex-col items-center justify-center overflow-hidden lg:overflow-visible select-none landscape-root"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleUploadSample}
        className="hidden"
      />

      {/* TE-INSPIRED CUDRUMZ MACHINED HARDWARE UNIT */}
      <main
        onContextMenu={(e) => e.preventDefault()}
        className="relative w-full max-w-[440px] lg:max-w-[1220px] h-full lg:h-auto te-chassis rounded-2xl p-2.5 sm:p-4 lg:p-5 flex flex-col justify-between gap-1.5 lg:gap-4 overflow-hidden select-none landscape-main"
      >
        {/* IN-CHASSIS PICKER OVERLAY (Replaces native browser selects so Chrome never opens toolbars/sheets) */}
        {overlay !== 'none' && (
          <div className="absolute inset-0 z-30 bg-[#0d0f13]/95 backdrop-blur-sm p-3 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-mono-tech uppercase tracking-wider text-zinc-200">
                {overlay === 'styles'
                  ? 'select random style'
                  : `part ${selectedPart.id + 1} · sample bank`}
              </span>
              <div className="flex items-center gap-2">
                {overlay === 'samples' && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="te-key px-2.5 py-1 rounded text-[10px] font-mono-tech text-sky-400 flex items-center gap-1"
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
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-auto">
                {RANDOM_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setRandomStyle(opt.id);
                      setOverlay('none');
                      handleRandomPattern(opt.id);
                    }}
                    className={`te-key h-11 rounded-lg px-3 text-xs font-mono-tech flex items-center justify-between transition-colors ${
                      randomStyle === opt.id
                        ? 'ring-1 ring-[#ff5500] text-white bg-[#2c2522]'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {randomStyle === opt.id && (
                      <span className="w-2 h-2 rounded-full bg-[#ff5500]" />
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 overflow-y-auto pr-1 flex-1 content-start">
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
                    className={`te-key rounded-md px-2.5 py-2 text-left flex flex-col justify-between transition-colors ${
                      selectedPart.sampleId === s.id
                        ? 'ring-1 ring-[#ff5500] bg-[#2a2320]'
                        : 'hover:bg-[#2d313b]'
                    }`}
                  >
                    <span className="text-[11px] font-medium text-white truncate">{s.name}</span>
                    <span className="text-[9px] font-mono-tech text-zinc-400">
                      {s.category} · {s.kit}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SMARTPHONE / MOBILE ZERO-SCROLL VIEW (< lg)                       */}
        {/* ================================================================= */}
        <div className="flex flex-col justify-between gap-1.5 h-full lg:hidden min-h-0 landscape:hidden">
          {/* 1. Mobile Top Strip: cudrumz + style + random + save */}
          <div className="flex items-center justify-between gap-1.5 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isPlaying
                    ? 'bg-[#ff5500] shadow-[0_0_8px_#ff5500]'
                    : 'bg-zinc-600'
                }`}
              />
              <span className="text-[15px] font-bold tracking-tight text-white lowercase">
                cudrumz
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setOverlay('styles')}
                className="te-key px-2 py-1 rounded text-[9.5px] font-mono-tech text-zinc-200 max-w-[82px] truncate"
              >
                {activeStyleLabel}
              </button>

              <button
                type="button"
                onClick={() => handleRandomPattern()}
                className="px-2.5 py-1 rounded bg-[#ff5500] hover:bg-[#ff661a] text-white font-semibold text-[10px] tracking-tight flex items-center gap-1 active:scale-95 transition-transform"
              >
                <Dices className="w-3 h-3" />
                <span>rnd</span>
              </button>

              <button
                type="button"
                onClick={handleWrite}
                className={`te-key px-2 py-1 rounded text-[9.5px] font-mono-tech ${
                  writeNotice ? 'text-emerald-400 ring-1 ring-emerald-400' : 'text-zinc-300'
                }`}
              >
                {writeNotice ? 'ok' : 'save'}
              </button>
            </div>
          </div>

          {/* 2. Mobile Vector OLED + Transport */}
          <div className="grid grid-cols-12 gap-1.5 items-stretch shrink-0">
            <div className="col-span-7">
              <OledDisplay
                pattern={pattern}
                selectedPart={selectedPart}
                currentStep={currentStep}
                isPlaying={isPlaying}
                customSamples={customSamples}
                compact
              />
            </div>

            <div className="col-span-5 flex flex-col justify-between gap-1">
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() => setIsRecording((r) => !r)}
                  aria-label="Record"
                  className={`te-key h-8 rounded flex items-center justify-center ${
                    isRecording ? 'ring-1 ring-rose-500' : ''
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isRecording ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]' : 'bg-zinc-300'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop"
                  className="te-key h-8 rounded flex items-center justify-center"
                >
                  <span className="w-2.5 h-2.5 bg-zinc-200 rounded-[1px]" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Play"
                  className={`h-8 rounded flex items-center justify-center text-[10px] font-bold transition-colors ${
                    isPlaying
                      ? 'bg-[#ff5500] text-white shadow-[0_0_12px_rgba(255,85,0,0.65)]'
                      : 'te-key text-zinc-100'
                  }`}
                >
                  ▶
                </button>
                <button
                  type="button"
                  onClick={handleTapTempo}
                  className="te-key h-8 rounded text-[9.5px] font-mono-tech text-zinc-200"
                >
                  tap
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() => cyclePreset(-1)}
                  className="te-key h-6 rounded text-[10px] font-mono-tech text-zinc-200"
                >
                  &lt;
                </button>
                <button
                  type="button"
                  onClick={() => cyclePreset(1)}
                  className="te-key h-6 rounded text-[10px] font-mono-tech text-zinc-200"
                >
                  &gt;
                </button>
                <button
                  type="button"
                  onClick={() => setPattern((p) => ({ ...p, bpm: Math.max(60, p.bpm - 2) }))}
                  className="te-key h-6 rounded text-[9.5px] font-mono-tech text-zinc-300"
                >
                  -bpm
                </button>
                <button
                  type="button"
                  onClick={() => setPattern((p) => ({ ...p, bpm: Math.min(200, p.bpm + 2) }))}
                  className="te-key h-6 rounded text-[9.5px] font-mono-tech text-zinc-300"
                >
                  +bpm
                </button>
              </div>
            </div>
          </div>

          {/* 3. Mobile TE Parameter Bank Switcher */}
          <div className="flex flex-col gap-1 flex-1 min-h-0 justify-center">
            <div className="grid grid-cols-4 gap-1 shrink-0">
              {(
                [
                  { id: 'oscFlt', label: 'osc · flt' },
                  { id: 'modAmp', label: 'mod · amp' },
                  { id: 'ifxRnd', label: 'fx · loop' },
                  { id: 'xyPad', label: 'xy pad' },
                ] as { id: MobilePanel; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobilePanel(tab.id)}
                  className={`te-key h-6 rounded text-[9px] font-mono-tech transition-colors ${
                    mobilePanel === tab.id
                      ? 'text-white ring-1 ring-[#ff5500] bg-[#2a2523]'
                      : 'text-zinc-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="te-well rounded-lg p-2 flex-1 min-h-[132px] flex flex-col justify-between">
              {mobilePanel === 'oscFlt' && (
                <div className="flex flex-col justify-between h-full gap-1.5">
                  <div className="grid grid-cols-4 gap-1 items-center my-auto">
                    <RotaryKnob
                      label="pitch"
                      value={selectedPart.pitch}
                      min={-12}
                      max={12}
                      defaultValue={0}
                      size="xs"
                      color="blue"
                      formatValue={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}`}
                      onChange={(v) => updateSelectedPart((p) => ({ ...p, pitch: v }))}
                    />
                    <RotaryKnob
                      label="cutoff"
                      value={selectedPart.filter.cutoff}
                      min={80}
                      max={18000}
                      defaultValue={14000}
                      logarithmic
                      size="sm"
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
                      size="xs"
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
                      size="xs"
                      color="white"
                      formatValue={(v) => `${Math.round(v * 100)}`}
                      onChange={(v) =>
                        updateSelectedPart((p) => ({
                          ...p,
                          filter: { ...p.filter, egInt: v },
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setOverlay('samples')}
                      className="te-key flex-1 min-w-0 h-6 px-2 rounded text-[10px] font-mono-tech text-sky-400 text-left truncate"
                    >
                      {currentSample?.name ?? 'sample'}
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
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
                          className={`te-key h-6 px-1.5 rounded text-[8.5px] font-mono-tech ${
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
                </div>
              )}

              {mobilePanel === 'modAmp' && (
                <div className="flex flex-col justify-between h-full gap-1.5">
                  <div className="grid grid-cols-5 gap-1 items-center">
                    <RotaryKnob
                      label="level"
                      value={selectedPart.level}
                      min={0}
                      max={1}
                      defaultValue={0.85}
                      size="xs"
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
                      size="xs"
                      color="white"
                      formatValue={(v) =>
                        Math.abs(v) < 0.05 ? 'c' : v < 0 ? `l${Math.round(-v * 50)}` : `r${Math.round(v * 50)}`
                      }
                      onChange={(v) => updateSelectedPart((p) => ({ ...p, pan: v }))}
                    />
                    <RotaryKnob
                      label="decay"
                      value={selectedPart.decay}
                      min={0.05}
                      max={1}
                      defaultValue={0.85}
                      size="xs"
                      color="blue"
                      formatValue={(v) => `${Math.round(v * 100)}`}
                      onChange={(v) => updateSelectedPart((p) => ({ ...p, decay: v }))}
                    />
                    <RotaryKnob
                      label="speed"
                      value={selectedPart.modulation.speed}
                      min={0.5}
                      max={18}
                      defaultValue={4.5}
                      size="xs"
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
                      size="xs"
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
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({
                          ...p,
                          modulation: {
                            ...p.modulation,
                            dest: p.modulation.dest === 'cutoff' ? 'pitch' : 'cutoff',
                          },
                        }))
                      }
                      className="te-key h-6 rounded text-[9px] font-mono-tech text-emerald-400"
                    >
                      mod:{selectedPart.modulation.dest === 'cutoff' ? 'flt' : 'ptc'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({
                          ...p,
                          drive: p.drive > 0.2 ? 0.05 : 0.45,
                        }))
                      }
                      className={`te-key h-6 rounded text-[9px] font-mono-tech ${
                        selectedPart.drive > 0.2 ? 'text-[#ff5500] ring-1 ring-[#ff5500]' : 'text-zinc-300'
                      }`}
                    >
                      drive
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, mfxSend: !p.mfxSend }))
                      }
                      className={`te-key h-6 rounded text-[9px] font-mono-tech ${
                        selectedPart.mfxSend ? 'text-white ring-1 ring-white/60' : 'text-zinc-400'
                      }`}
                    >
                      mfx
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({
                          ...p,
                          delaySend: p.delaySend > 0.1 ? 0 : 0.35,
                          reverbSend: p.reverbSend > 0.1 ? 0 : 0.35,
                        }))
                      }
                      className={`te-key h-6 rounded text-[9px] font-mono-tech ${
                        selectedPart.delaySend > 0.1 || selectedPart.reverbSend > 0.1
                          ? 'text-sky-400 ring-1 ring-sky-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      send
                    </button>
                  </div>
                </div>
              )}

              {mobilePanel === 'ifxRnd' && (
                <div className="flex flex-col justify-between h-full gap-1">
                  <FxVisualizer
                    effects={pattern.effects}
                    isPlaying={isPlaying}
                    currentStep={currentStep}
                    ifxOn={selectedPart.ifxOn}
                  />

                  <div className="grid grid-cols-4 gap-1 items-center">
                    <RotaryKnob
                      label={activeIfx}
                      value={ifxMixValue}
                      min={0}
                      max={1}
                      defaultValue={0.28}
                      size="xs"
                      color="orange"
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      onChange={setIfxMix}
                    />
                    <RotaryKnob
                      label="edit"
                      value={ifxEditValue}
                      min={activeIfx === 'delay' ? 0.06 : activeIfx === 'reverb' ? 0.3 : activeIfx === 'chorus' ? 0.2 : 0}
                      max={activeIfx === 'delay' ? 0.65 : activeIfx === 'reverb' ? 3.5 : activeIfx === 'chorus' ? 6 : 1}
                      size="xs"
                      color="mint"
                      formatValue={(v) =>
                        activeIfx === 'delay'
                          ? `${Math.round(v * 1000)}ms`
                          : activeIfx === 'reverb'
                            ? `${v.toFixed(1)}s`
                            : `${Math.round(v * 100)}`
                      }
                      onChange={setIfxEdit}
                    />
                    <RotaryKnob
                      label="swing"
                      value={pattern.swing}
                      min={0}
                      max={0.55}
                      defaultValue={0.08}
                      size="xs"
                      color="blue"
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => setPattern((p) => ({ ...p, swing: v }))}
                    />
                    <RotaryKnob
                      label="vol"
                      value={pattern.effects.masterVolume}
                      min={0}
                      max={1}
                      defaultValue={0.85}
                      size="xs"
                      color="white"
                      formatValue={(v) => `${Math.round(v * 100)}`}
                      onChange={(v) =>
                        setPattern((p) => ({
                          ...p,
                          effects: { ...p.effects, masterVolume: v },
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (ifxTypes.indexOf(activeIfx) + 1) % ifxTypes.length;
                        setPattern((p) => ({
                          ...p,
                          effects: { ...p.effects, activeIfx: ifxTypes[nextIdx] },
                        }));
                      }}
                      className="te-key h-6 px-2 rounded text-[9px] font-mono-tech text-sky-400"
                    >
                      {activeIfx}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedPart((p) => ({ ...p, ifxOn: !p.ifxOn }))}
                      className={`te-key h-6 px-2 rounded text-[9px] font-mono-tech ${
                        selectedPart.ifxOn ? 'text-white ring-1 ring-sky-400' : 'text-zinc-400'
                      }`}
                    >
                      fx:{selectedPart.ifxOn ? 'on' : 'off'}
                    </button>
                    <div className="flex items-center gap-1 flex-1 bg-[#1b1e25] px-1.5 py-0.5 rounded border border-white/10">
                      <span className="text-[8.5px] font-mono-tech text-zinc-400">len</span>
                      <input
                        type="range"
                        aria-label="Loop step count up to 16 mobile"
                        min={1}
                        max={16}
                        value={pattern.stepCount}
                        onChange={(e) =>
                          setPattern((p) => ({ ...p, stepCount: Number(e.target.value) }))
                        }
                        className="w-full accent-[#ff5500]"
                        style={{ touchAction: 'none' }}
                      />
                      <span className="text-[9.5px] font-mono-tech font-bold text-white w-4 text-right">
                        {pattern.stepCount}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRandomPart}
                      className="te-key h-6 px-1.5 rounded text-[9px] font-mono-tech text-amber-300"
                    >
                      rnd pt
                    </button>
                  </div>
                </div>
              )}

              {mobilePanel === 'xyPad' && (
                <div className="flex flex-col gap-1.5 h-full">
                  <div className="flex-1 min-h-0">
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
                        className={`te-key h-6 rounded text-[9px] font-mono-tech px-1 ${
                          btn.active ? 'text-[#ff5500] ring-1 ring-[#ff5500]' : 'text-zinc-400'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4. Mobile Mode Bar + 8-Part Strip + 2x8 16-Pad Deck */}
          <div className="flex flex-col gap-1.5 shrink-0">
            <div className="grid grid-cols-7 gap-1">
              <button
                type="button"
                onClick={() => updateSelectedPart((p) => ({ ...p, mute: !p.mute }))}
                className={`te-key h-6 rounded text-[8.5px] font-mono-tech ${
                  selectedPart.mute ? 'text-rose-400 ring-1 ring-rose-500' : 'text-zinc-300'
                }`}
              >
                mute
              </button>
              <button
                type="button"
                onClick={handlePartErase}
                className="te-key h-6 rounded text-[8.5px] font-mono-tech text-zinc-300"
              >
                erase
              </button>
              {(
                [
                  { id: 'trigger', label: 'trig' },
                  { id: 'sequencer', label: 'seq' },
                  { id: 'keyboard', label: 'key' },
                  { id: 'stepJump', label: 'jump' },
                  { id: 'patternSet', label: 'pat' },
                ] as { id: PadMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPadMode(m.id)}
                  className={`te-key h-6 rounded text-[8.5px] font-mono-tech ${
                    padMode === m.id ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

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
              onSelectPart={setSelectedPartId}
              onTriggerPart={handleTriggerPart}
              onToggleStep={(partId, stepIndex, accentMode) => {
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
              }}
              onJumpStep={(stepIndex) => audioEngine.jumpToStep(stepIndex)}
              onLoadPreset={(presetIdx) => setPattern(clonePattern(FACTORY_PRESETS[presetIdx]))}
              onQuickRandomStyle={(style) => handleRandomPattern(style)}
              onToggleMute={(partId) =>
                setPattern((prev) => ({
                  ...prev,
                  parts: prev.parts.map((p) =>
                    p.id === partId ? { ...p, mute: !p.mute } : p
                  ),
                }))
              }
            />
          </div>
        </div>

        {/* ================================================================= */}
        {/* DESKTOP TE INDUSTRIAL GROOVEBOX LAYOUT (lg+)                      */}
        {/* ================================================================= */}
        <div className="hidden lg:flex flex-col gap-4 landscape:flex landscape-desktop">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isPlaying ? 'bg-[#ff5500] shadow-[0_0_8px_#ff5500]' : 'bg-zinc-600'
                  }`}
                />
                <h1 className="text-xl font-bold tracking-tight text-white lowercase">
                  cudrumz
                </h1>
              </div>

              <div className="flex items-center gap-3 pl-3 border-l border-white/10">
                <RotaryKnob
                  label="vol"
                  value={pattern.effects.masterVolume}
                  min={0}
                  max={1}
                  defaultValue={0.85}
                  size="xs"
                  color="white"
                  formatValue={(v) => `${Math.round(v * 100)}`}
                  onChange={(v) =>
                    setPattern((p) => ({
                      ...p,
                      effects: { ...p.effects, masterVolume: v },
                    }))
                  }
                />
                <RotaryKnob
                  label="swing"
                  value={pattern.swing}
                  min={0}
                  max={0.55}
                  defaultValue={0.08}
                  size="xs"
                  color="blue"
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => setPattern((p) => ({ ...p, swing: v }))}
                />
                <RotaryKnob
                  label="tempo"
                  value={pattern.bpm}
                  min={60}
                  max={200}
                  defaultValue={134}
                  size="xs"
                  color="orange"
                  formatValue={(v) => `${Math.round(v)}`}
                  onChange={(v) => setPattern((p) => ({ ...p, bpm: Math.round(v) }))}
                />
              </div>
            </div>

            {/* Random Pattern Strip (zero native selects) */}
            <div className="flex items-center gap-2 te-well px-3 py-1.5 rounded-lg">
              <button
                type="button"
                onClick={() => handleRandomPattern()}
                className="px-3 py-1.5 rounded bg-[#ff5500] hover:bg-[#ff661a] text-white font-semibold text-xs lowercase flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <Dices className="w-3.5 h-3.5" />
                <span>random pattern</span>
              </button>

              <button
                type="button"
                onClick={() => setOverlay('styles')}
                className="te-key px-2.5 py-1.5 rounded text-[11px] font-mono-tech text-zinc-200 hover:text-white"
              >
                style: {activeStyleLabel}
              </button>

              <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#181b21] border border-white/10">
                <span className="text-[10px] font-mono-tech text-zinc-400">steps</span>
                <input
                  type="range"
                  aria-label="Loop step count up to 16 desktop"
                  min={1}
                  max={16}
                  value={pattern.stepCount}
                  onChange={(e) =>
                    setPattern((p) => ({ ...p, stepCount: Number(e.target.value) }))
                  }
                  className="w-16 accent-[#ff5500] cursor-pointer"
                  style={{ touchAction: 'none' }}
                />
                <span className="text-[11px] font-mono-tech font-bold text-white w-4 text-right">
                  {pattern.stepCount}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setRandomizeSamples((v) => !v)}
                className={`te-key px-2 py-1.5 rounded text-[10px] font-mono-tech ${
                  randomizeSamples ? 'text-sky-400 ring-1 ring-sky-400' : 'text-zinc-400'
                }`}
              >
                rnd kit
              </button>
            </div>
          </div>

          {/* Main Desktop Grid */}
          <div className="grid grid-cols-12 gap-4 items-stretch">
            {/* Left Column: OLED + Transport + XY Pad */}
            <div className="col-span-3 flex flex-col justify-between gap-3">
              <OledDisplay
                pattern={pattern}
                selectedPart={selectedPart}
                currentStep={currentStep}
                isPlaying={isPlaying}
                customSamples={customSamples}
              />

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsRecording((r) => !r)}
                  className={`te-key h-10 rounded flex items-center justify-center ${
                    isRecording ? 'ring-1 ring-rose-500' : ''
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full ${
                      isRecording ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]' : 'bg-zinc-300'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="te-key h-10 rounded flex items-center justify-center"
                >
                  <span className="w-3 h-3 bg-zinc-200 rounded-[1px]" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className={`h-10 rounded flex items-center justify-center text-xs font-bold transition-colors ${
                    isPlaying
                      ? 'bg-[#ff5500] text-white shadow-[0_0_14px_rgba(255,85,0,0.65)]'
                      : 'te-key text-zinc-100'
                  }`}
                >
                  ▶
                </button>
                <button
                  type="button"
                  onClick={handleTapTempo}
                  className="te-key h-10 rounded text-[11px] font-mono-tech text-zinc-200"
                >
                  tap
                </button>
              </div>

              <div className="flex-1 flex flex-col">
                <XyKaossPad
                  target={xyTarget}
                  xNorm={xyPos.x}
                  yNorm={xyPos.y}
                  hold={mfxHold}
                  gateArp={gateArp}
                  onChange={handleXyChange}
                  onArpTick={handleArpTick}
                />
              </div>

              <div className="grid grid-cols-4 gap-1.5">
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
                    className={`te-key h-7 rounded text-[9.5px] font-mono-tech ${
                      btn.active ? 'text-[#ff5500] ring-1 ring-[#ff5500]' : 'text-zinc-400'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Section: 5 TE Color-Coded Encoder Modules + Mode Bar + 2x8 Pads */}
            <div className="col-span-9 flex flex-col justify-between gap-3">
              <div className="grid grid-cols-6 gap-2.5 te-well rounded-xl p-3">
                {/* Preset & Sample Nav */}
                <div className="flex flex-col items-center justify-between gap-2">
                  <RotaryKnob
                    label="sample"
                    value={allSamples.findIndex((s) => s.id === selectedPart.sampleId)}
                    min={0}
                    max={Math.max(1, allSamples.length - 1)}
                    size="lg"
                    color="white"
                    formatValue={() => currentSample?.shortName ?? 'usr'}
                    onChange={(v) => {
                      const idx = Math.round(v);
                      const s = allSamples[idx];
                      if (s) updateSelectedPart((p) => ({ ...p, sampleId: s.id }));
                    }}
                  />
                  <div className="grid grid-cols-2 gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => cyclePreset(-1)}
                      className="te-key h-6 rounded text-[10px] font-mono-tech text-zinc-200"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={() => cyclePreset(1)}
                      className="te-key h-6 rounded text-[10px] font-mono-tech text-zinc-200"
                    >
                      &gt;
                    </button>
                    <button
                      type="button"
                      onClick={handleRandomPart}
                      className="te-key h-6 rounded text-[8.5px] font-mono-tech text-amber-300"
                    >
                      rnd pt
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="te-key h-6 rounded text-[8.5px] font-mono-tech text-sky-400"
                    >
                      load
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftHeld((s) => !s)}
                      className={`te-key h-6 rounded text-[9px] font-mono-tech ${
                        shiftHeld ? 'ring-1 ring-amber-400 text-amber-300' : 'text-zinc-300'
                      }`}
                    >
                      shift
                    </button>
                    <button
                      type="button"
                      onClick={handleWrite}
                      className={`te-key h-6 rounded text-[9px] font-mono-tech ${
                        writeNotice ? 'ring-1 ring-emerald-400 text-emerald-400' : 'text-zinc-300'
                      }`}
                    >
                      {writeNotice ? 'saved' : 'save'}
                    </button>
                  </div>
                </div>

                {/* Oscillator */}
                <div className="flex flex-col items-center justify-between gap-2 border-l border-white/10 pl-2">
                  <span className="text-[10px] font-mono-tech lowercase text-zinc-400">
                    oscillator
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <RotaryKnob
                      label="pitch"
                      value={selectedPart.pitch}
                      min={-12}
                      max={12}
                      defaultValue={0}
                      size="sm"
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
                      size="sm"
                      color="orange"
                      formatValue={(v) => `${Math.round(v * 100)}`}
                      onChange={(v) => updateSelectedPart((p) => ({ ...p, drive: v }))}
                    />
                  </div>
                  <div className="flex flex-col gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => setOverlay('samples')}
                      className="te-key w-full px-2 py-1 rounded text-[10px] font-mono-tech text-sky-400 truncate text-center"
                    >
                      {currentSample?.shortName ?? 'sample'}
                    </button>
                    <div className="flex items-center gap-1 w-full">
                      <button
                        type="button"
                        onClick={() => cycleSample(-1)}
                        className="te-key flex-1 h-5 rounded text-[9px] font-mono-tech text-zinc-300"
                      >
                        prev
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleSample(1)}
                        className="te-key flex-1 h-5 rounded text-[9px] font-mono-tech text-zinc-300"
                      >
                        next
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filter */}
                <div className="flex flex-col items-center justify-between gap-2 border-l border-white/10 pl-2">
                  <span className="text-[10px] font-mono-tech lowercase text-zinc-400">
                    filter
                  </span>
                  <RotaryKnob
                    label="cutoff"
                    value={selectedPart.filter.cutoff}
                    min={80}
                    max={18000}
                    defaultValue={14000}
                    logarithmic
                    size="md"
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
                  <div className="grid grid-cols-2 gap-2">
                    <RotaryKnob
                      label="reso"
                      value={selectedPart.filter.resonance}
                      min={0.5}
                      max={18}
                      defaultValue={1.2}
                      size="xs"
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
                      size="xs"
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
                  <div className="grid grid-cols-3 gap-1 w-full">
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
                        className={`te-key h-5 rounded text-[8.5px] font-mono-tech ${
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

                {/* Modulation */}
                <div className="flex flex-col items-center justify-between gap-2 border-l border-white/10 pl-2">
                  <span className="text-[10px] font-mono-tech lowercase text-zinc-400">
                    modulation
                  </span>
                  <RotaryKnob
                    label="speed"
                    value={selectedPart.modulation.speed}
                    min={0.5}
                    max={18}
                    defaultValue={4.5}
                    size="md"
                    color="mint"
                    formatValue={(v) => `${v.toFixed(1)}hz`}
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
                    size="sm"
                    color="mint"
                    formatValue={(v) => `${Math.round(v * 100)}`}
                    onChange={(v) =>
                      updateSelectedPart((p) => ({
                        ...p,
                        modulation: { ...p.modulation, depth: v },
                      }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-1 w-full">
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
                        className={`te-key h-5 rounded text-[8.5px] font-mono-tech ${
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

                {/* Amp / EG */}
                <div className="flex flex-col items-center justify-between gap-2 border-l border-white/10 pl-2">
                  <span className="text-[10px] font-mono-tech lowercase text-zinc-400">
                    amp / eg
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <RotaryKnob
                      label="level"
                      value={selectedPart.level}
                      min={0}
                      max={1}
                      defaultValue={0.85}
                      size="xs"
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
                      size="xs"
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
                      size="xs"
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
                      size="xs"
                      color="blue"
                      formatValue={(v) => `${Math.round(v * 100)}`}
                      onChange={(v) => updateSelectedPart((p) => ({ ...p, decay: v }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1 w-full">
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, mfxSend: !p.mfxSend }))
                      }
                      className={`te-key h-5 rounded text-[8.5px] font-mono-tech ${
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
                          delaySend: p.delaySend > 0.1 ? 0 : 0.35,
                          reverbSend: p.reverbSend > 0.1 ? 0 : 0.35,
                        }))
                      }
                      className={`te-key h-5 rounded text-[8.5px] font-mono-tech ${
                        selectedPart.delaySend > 0.1 || selectedPart.reverbSend > 0.1
                          ? 'text-sky-400 ring-1 ring-sky-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      send
                    </button>
                  </div>
                </div>

                {/* Effects */}
                <div className="flex flex-col items-center justify-between gap-1.5 border-l border-white/10 pl-2">
                  <span className="text-[10px] font-mono-tech lowercase text-zinc-400">
                    effects
                  </span>
                  <FxVisualizer
                    effects={pattern.effects}
                    isPlaying={isPlaying}
                    currentStep={currentStep}
                    ifxOn={selectedPart.ifxOn}
                    compact
                  />
                  <RotaryKnob
                    label={activeIfx}
                    value={ifxMixValue}
                    min={0}
                    max={1}
                    defaultValue={0.28}
                    size="sm"
                    color="orange"
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={setIfxMix}
                  />
                  <RotaryKnob
                    label="edit"
                    value={ifxEditValue}
                    min={activeIfx === 'delay' ? 0.06 : activeIfx === 'reverb' ? 0.3 : activeIfx === 'chorus' ? 0.2 : 0}
                    max={activeIfx === 'delay' ? 0.65 : activeIfx === 'reverb' ? 3.5 : activeIfx === 'chorus' ? 6 : 1}
                    size="sm"
                    color="mint"
                    formatValue={(v) =>
                      activeIfx === 'delay'
                        ? `${Math.round(v * 1000)}ms`
                        : activeIfx === 'reverb'
                          ? `${v.toFixed(1)}s`
                          : activeIfx === 'chorus'
                            ? `${v.toFixed(1)}hz`
                            : `${Math.round(v * 100)}`
                    }
                    onChange={setIfxEdit}
                  />
                  <div className="grid grid-cols-2 gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (ifxTypes.indexOf(activeIfx) + 1) % ifxTypes.length;
                        setPattern((p) => ({
                          ...p,
                          effects: { ...p.effects, activeIfx: ifxTypes[nextIdx] },
                        }));
                      }}
                      className="te-key h-5 rounded text-[8.5px] font-mono-tech text-sky-400"
                    >
                      {activeIfx.slice(0, 5)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedPart((p) => ({ ...p, ifxOn: !p.ifxOn }))
                      }
                      className={`te-key h-5 rounded text-[8.5px] font-mono-tech ${
                        selectedPart.ifxOn ? 'text-white ring-1 ring-sky-400' : 'text-zinc-400'
                      }`}
                    >
                      fx:{selectedPart.ifxOn ? 'on' : 'off'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Mode Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPartId((id) => (id + 7) % 8)}
                    className="te-key h-7 px-2.5 rounded text-[10px] font-mono-tech text-zinc-200"
                  >
                    &lt; part
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPartId((id) => (id + 1) % 8)}
                    className="te-key h-7 px-2.5 rounded text-[10px] font-mono-tech text-zinc-200"
                  >
                    part &gt;
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedPart((p) => ({ ...p, mute: !p.mute }))
                    }
                    className={`te-key h-7 px-2.5 rounded text-[10px] font-mono-tech ${
                      selectedPart.mute ? 'text-rose-400 ring-1 ring-rose-500' : 'text-zinc-300'
                    }`}
                  >
                    mute
                  </button>
                  <button
                    type="button"
                    onClick={handlePartErase}
                    className="te-key h-7 px-2.5 rounded text-[10px] font-mono-tech text-zinc-300 hover:text-rose-300"
                  >
                    {shiftHeld ? 'erase all' : 'erase'}
                  </button>

                  {(
                    [
                      { id: 'trigger', label: 'trigger' },
                      { id: 'sequencer', label: 'sequencer' },
                      { id: 'keyboard', label: 'keyboard' },
                      { id: 'chord', label: 'chord' },
                      { id: 'stepJump', label: 'step jump' },
                      { id: 'patternSet', label: 'patterns' },
                    ] as { id: PadMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPadMode(m.id)}
                      className={`te-key h-7 px-2.5 rounded text-[10px] font-mono-tech ${
                        padMode === m.id ? 'text-white ring-1 ring-[#ff5500]' : 'text-zinc-400'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3].map((q) => {
                    const activeQuarter = isPlaying && currentBarQuarter === q;
                    return (
                      <div
                        key={q}
                        className={`te-key w-6 h-7 rounded flex items-center justify-center text-[10px] font-mono-tech ${
                          activeQuarter
                            ? 'text-white ring-1 ring-[#ff5500]'
                            : q * 4 < pattern.stepCount
                              ? 'text-zinc-300'
                              : 'text-zinc-600'
                        }`}
                      >
                        {q + 1}
                      </div>
                    );
                  })}
                </div>
              </div>

              <StepSequencer
                compact
                parts={pattern.parts}
                stepCount={pattern.stepCount}
                currentStep={currentStep}
                isPlaying={isPlaying}
                selectedPartId={selectedPartId}
                padMode={padMode}
                customSamples={customSamples}
                flashingPads={flashingPads}
                activePresetId={pattern.id}
                onSelectPart={setSelectedPartId}
                onTriggerPart={handleTriggerPart}
                onToggleStep={(partId, stepIndex, accentMode) => {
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
                }}
                onJumpStep={(stepIndex) => audioEngine.jumpToStep(stepIndex)}
                onLoadPreset={(presetIdx) => setPattern(clonePattern(FACTORY_PRESETS[presetIdx]))}
                onQuickRandomStyle={(style) => handleRandomPattern(style)}
                onToggleMute={(partId) =>
                  setPattern((prev) => ({
                    ...prev,
                    parts: prev.parts.map((p) =>
                      p.id === partId ? { ...p, mute: !p.mute } : p
                    ),
                  }))
                }
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
