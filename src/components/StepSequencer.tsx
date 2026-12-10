
import React from 'react';
import { BUILTIN_SAMPLES } from '../audio/sampleBank';
import { FACTORY_PRESETS } from '../audio/randomizer';
import { DrumPart, PadMode, RandomStyle, SampleDef } from '../audio/types';

interface StepSequencerProps { 
  compact?: boolean;
  parts: DrumPart[];
  stepCount: number;
  currentStep: number;
  isPlaying: boolean;
  selectedPartId: number;
  padMode: PadMode;
  customSamples: SampleDef[];
  flashingPads: Record<number, number>;
  activePresetId: string;
  onSelectPart: (partId: number) => void;
  onTriggerPart: (partId: number, pitchOffset?: number, chord?: boolean) => void;
  onToggleStep: (partId: number, stepIndex: number, accentMode?: boolean) => void;
  onJumpStep: (stepIndex: number) => void;
  onLoadPreset: (presetIndex: number) => void;
  onQuickRandomStyle: (style: RandomStyle) => void;
  onToggleMute: (partId: number) => void;
}

const SCALE_NOTES = [
  { label: 'C3', semi: -12 },
  { label: 'Eb3', semi: -9 },
  { label: 'F3', semi: -7 },
  { label: 'G3', semi: -5 },
  { label: 'Bb3', semi: -2 },
  { label: 'C4', semi: 0 },
  { label: 'Eb4', semi: 3 },
  { label: 'F4', semi: 5 },
  { label: 'G4', semi: 7 },
  { label: 'Bb4', semi: 10 },
  { label: 'C5', semi: 12 },
  { label: 'Eb5', semi: 15 },
  { label: 'F5', semi: 17 },
  { label: 'G5', semi: 19 },
  { label: 'Bb5', semi: 22 },
  { label: 'C6', semi: 24 },
];

const QUICK_RANDOM_STYLES: { style: RandomStyle; label: string }[] = [
  { style: 'techno', label: 'tech' },
  { style: 'house', label: 'hous' },
  { style: 'electro', label: 'elct' },
  { style: 'breakbeat', label: 'brk' },
  { style: 'jungle', label: 'jngl' },
  { style: 'trap', label: 'trap' },
  { style: 'afro', label: 'afro' },
  { style: 'euclidean', label: 'eucl' },
];

const SHORT_PART_CODES = ['kick', 'snr', 'clp', 'ch', 'oh', 'tom', 'perc', 'synth'];

export const StepSequencer: React.FC<StepSequencerProps> = ({  
  compact = false,
  parts,
  stepCount,
  currentStep,
  isPlaying,
  selectedPartId,
  padMode,
  customSamples,
  flashingPads,
  activePresetId,
  onSelectPart,
  onTriggerPart,
  onToggleStep,
  onJumpStep,
  onLoadPreset,
  onQuickRandomStyle,
  onToggleMute,
}) => {
  const activePart = parts[selectedPartId] ?? parts[0];
  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const anySolo = parts.some((p) => p.solo);

  if (compact) {
    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="cudrumz-compact-sequencer flex flex-col gap-2 w-full min-h-0 select-none"
      >
        <div className="cudrumz-compact-tracks grid grid-cols-8 gap-1">
          {parts.map((part) => {
            const selected = part.id === selectedPartId;
            const sample = allSamples.find((s) => s.id === part.sampleId);
            const hits = part.steps.slice(0, stepCount).filter((s) => s.active).length;

            return (
              <button
                key={part.id}
                type="button"
                onClick={() => {
                  onSelectPart(part.id);
                  onTriggerPart(part.id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onToggleMute(part.id);
                }}
                title={`${part.name} – ${sample?.name ?? 'Sample'}`}
                className={`te-key rounded-md px-1 py-1.5 flex flex-col items-center justify-center gap-1 min-w-0 ${
                  selected
                    ? 'ring-1 ring-[#ff5500] bg-[#303744]'
                    : 'text-zinc-400'
                }`}
              >
                <span className="text-[9px] font-mono-tech font-bold truncate max-w-full">
                  {SHORT_PART_CODES[part.id] ?? part.shortLabel}
                </span>
                <span className={`w-2 h-2 rounded-full ${
                  part.mute
                    ? 'bg-rose-500'
                    : selected
                      ? 'bg-[#ff5500] shadow-[0_0_7px_#ff5500]'
                      : hits > 0
                        ? 'bg-sky-400'
                        : 'bg-zinc-600'
                }`} />
                <span className="text-[8px] text-zinc-500 font-mono-tech">
                  {hits}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cudrumz-led-strip te-well rounded-lg px-2 py-2">
          <div className="grid grid-cols-16 gap-1.5">
            {Array.from({ length: 16 }, (_, idx) => {
              const active = activePart.steps[idx]?.active;
              const accent = activePart.steps[idx]?.accent;
              const inLoop = idx < stepCount;
              const playhead = isPlaying && currentStep === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!inLoop}
                  aria-label={`Step ${idx + 1}${active ? ', aktiv' : ', inaktiv'}`}
                  onClick={() => onToggleStep(selectedPartId, idx)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (inLoop) onToggleStep(selectedPartId, idx, true);
                  }}
                  className={`cudrumz-led-step rounded-md flex flex-col items-center justify-center gap-1 ${
                    !inLoop ? 'opacity-20' : ''
                  } ${playhead ? 'ring-1 ring-white' : ''}`}
                >
                  <span className="text-[8px] font-mono-tech text-zinc-500">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className={`cudrumz-led-dot ${
                    playhead
                      ? 'bg-white shadow-[0_0_10px_#fff]'
                      : active
                        ? accent
                          ? 'bg-amber-400 shadow-[0_0_9px_#fbbf24]'
                          : 'bg-[#ff5500] shadow-[0_0_9px_#ff5500]'
                        : 'bg-zinc-700'
                  }`} />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between px-1 pt-1">
            <span className="text-[8px] text-zinc-500 font-mono-tech">
              {activePart.name}
            </span>
            <span className="text-[8px] text-zinc-500 font-mono-tech">
              {stepCount} STEPS
            </span>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="cudrumz-sequencer flex flex-col gap-1.5 sm:gap-2 flex-1 justify-end lg:justify-between min-h-0 select-none"
    >
      {/* Eight compact instrument pads */}
      <div className="cudrumz-track-pads grid grid-cols-8 gap-1.5 justify-center mx-auto">
        {parts.map((part) => {
          const isSelected = part.id === selectedPartId;
          const isAudible = anySolo ? part.solo : !part.mute;
          const sample = allSamples.find((s) => s.id === part.sampleId);
          const hitCount = part.steps.slice(0, stepCount).filter((s) => s.active).length;

          return (
            <button
              key={part.id}
              type="button"
              onClick={() => {
                onSelectPart(part.id);
                onTriggerPart(part.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                onToggleMute(part.id);
              }}
              title={`${part.name} (${sample?.name ?? 'Sample'})`}
              aria-label={`${part.name}, ${hitCount} aktive Steps`}
              className={`cudrumz-track-pad te-key rounded-md w-12 h-12 min-w-12 aspect-square p-1 flex flex-col items-center justify-between transition-colors focus-visible:outline-none ${
                isSelected
                  ? 'ring-1 ring-[#ff5500] bg-[#2c2f39]'
                  : 'hover:bg-[#2c303a]'
              }`}
            >
              <span className="flex items-center justify-between w-full">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    part.mute
                      ? 'bg-rose-500'
                      : isSelected
                        ? 'bg-[#ff5500]'
                        : hitCount > 0 && isAudible
                          ? 'bg-sky-400'
                          : 'bg-zinc-600'
                  }`}
                />
                <span className="text-[7px] font-mono-tech text-zinc-400">
                  {String(part.id + 1).padStart(2, '0')}
                </span>
              </span>

              <span
                className={`text-[9px] font-mono-tech font-semibold lowercase leading-none ${
                  isAudible ? 'text-zinc-100' : 'text-zinc-500 line-through'
                }`}
              >
                {SHORT_PART_CODES[part.id] ?? part.shortLabel.toLowerCase()}
              </span>

              <span className="text-[7px] font-mono-tech text-zinc-500 leading-none">
                {hitCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* 16 Square Step Pads */}
      <div className="te-well rounded-lg p-1.5 sm:p-2 flex flex-col justify-center">
        <div className="grid grid-cols-8 gap-1 sm:gap-2">
          {Array.from({ length: 16 }, (_, idx) => {
            const inLoop = idx < stepCount;
            const isPlayhead = isPlaying && currentStep === idx;

            let ledColor = 'bg-zinc-700/60';
            let topLabel = String(idx + 1).padStart(2, '0');
            let bottomLabel = '';
            let disabled = false;

            if (padMode === 'sequencer' || padMode === 'stepJump') {
              const cell = activePart.steps[idx];
              disabled = !inLoop;

              if (isPlayhead) {
                ledColor = 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]';
              } else if (cell?.active && inLoop) {
                ledColor = cell.accent
                  ? 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]'
                  : 'bg-[#ff5500] shadow-[0_0_10px_rgba(255,85,0,0.85)]';
              }

              bottomLabel = padMode === 'stepJump' ? 'jmp' : cell?.accent ? 'acc' : '';
            } else if (padMode === 'trigger') {
              if (idx < 8) {
                const p = parts[idx];
                topLabel = SHORT_PART_CODES[idx] ?? p.shortLabel.toLowerCase();
                bottomLabel = `${idx + 1}`;
                ledColor = flashingPads[idx]
                  ? 'bg-white shadow-[0_0_10px_#fff]'
                  : idx === selectedPartId
                    ? 'bg-sky-400 shadow-[0_0_10px_#38bdf8]'
                    : 'bg-[#ff5500] shadow-[0_0_8px_rgba(255,85,0,0.7)]';
              } else {
                const styleItem = QUICK_RANDOM_STYLES[idx - 8];
                topLabel = 'rnd';
                bottomLabel = styleItem.label;
                ledColor = 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]';
              }
            } else if (padMode === 'keyboard' || padMode === 'chord') {
              const note = SCALE_NOTES[idx];
              topLabel = note.label.toLowerCase();
              bottomLabel = padMode === 'chord'
                ? 'chd'
                : `${note.semi >= 0 ? '+' : ''}${note.semi}`;

              ledColor = isPlayhead
                ? 'bg-white shadow-[0_0_10px_#fff]'
                : idx === 5
                  ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                  : 'bg-[#ff5500]/80';
            } else if (padMode === 'patternSet') {
              if (idx < FACTORY_PRESETS.length) {
                const preset = FACTORY_PRESETS[idx];
                topLabel = `0${idx + 1}`;
                bottomLabel = preset.name.slice(4, 8).toLowerCase();
                ledColor = activePresetId === preset.id
                  ? 'bg-white shadow-[0_0_10px_#fff]'
                  : 'bg-sky-400 shadow-[0_0_8px_#38bdf8]';
              } else {
                const styleItem = QUICK_RANDOM_STYLES[idx - 8];
                topLabel = 'rnd';
                bottomLabel = styleItem.label;
                ledColor = 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (padMode === 'sequencer' && inLoop) {
                    onToggleStep(selectedPartId, idx, true);
                  }
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (disabled) return;

                  if (padMode === 'sequencer') {
                    onToggleStep(selectedPartId, idx, e.shiftKey);
                  } else if (padMode === 'stepJump') {
                    onJumpStep(idx);
                  } else if (padMode === 'trigger') {
                    if (idx < 8) {
                      onSelectPart(idx);
                      onTriggerPart(idx);
                    } else {
                      onQuickRandomStyle(QUICK_RANDOM_STYLES[idx - 8].style);
                    }
                  } else if (padMode === 'keyboard') {
                    onTriggerPart(selectedPartId, SCALE_NOTES[idx].semi, false);
                  } else if (padMode === 'chord') {
                    onTriggerPart(selectedPartId, SCALE_NOTES[idx].semi, true);
                  } else if (padMode === 'patternSet') {
                    if (idx < FACTORY_PRESETS.length) {
                      onLoadPreset(idx);
                    } else {
                      onQuickRandomStyle(QUICK_RANDOM_STYLES[idx - 8].style);
                    }
                  }
                }}
                className={`te-pad relative h-[48px] w-[48px] min-w-[48px] aspect-square justify-self-center rounded-md p-1 flex flex-col items-center justify-between transition-transform duration-75 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                  disabled
                    ? 'opacity-25 cursor-not-allowed'
                    : 'cursor-pointer hover:brightness-110 active:scale-[0.95]'
                } ${isPlayhead && padMode === 'sequencer' ? 'ring-1 ring-white' : ''}`}
              >
                <span className="self-start text-[7.5px] sm:text-[9px] font-mono-tech text-zinc-400 leading-none">
                  {topLabel}
                </span>

                <span className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full transition-all ${ledColor}`} />

                <span className="text-[7px] sm:text-[8px] font-mono-tech text-zinc-400 leading-none h-2 truncate max-w-full">
                  {bottomLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
