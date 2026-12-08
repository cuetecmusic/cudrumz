
import React from 'react';
import { BUILTIN_SAMPLES } from '../audio/sampleBank';
import { FACTORY_PRESETS } from '../audio/randomizer';
import { DrumPart, PadMode, RandomStyle, SampleDef } from '../audio/types';

interface StepSequencerProps {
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

const SHORT_PART_CODES = ['bd', 'sd', 'cp', 'ch', 'oh', 'tm', 'pc', 'sy'];

export const StepSequencer: React.FC<StepSequencerProps> = ({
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

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="flex flex-col gap-1.5 sm:gap-2 flex-1 justify-end lg:justify-between min-h-0 select-none"
    >
      {/* 8-Part Track Strip (Single 8-col row, zero scroll) */}
      <div className="grid grid-cols-8 gap-1 sm:gap-1.5">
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
              className={`te-key rounded-md px-1 py-1 sm:px-2 sm:py-1.5 flex flex-col justify-between transition-colors text-left focus-visible:outline-none ${
                isSelected ? 'ring-1 ring-[#ff5500] bg-[#2c2f39]' : 'hover:bg-[#2c303a]'
              }`}
            >
              <div className="flex items-center justify-between gap-0.5 w-full">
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
                <span
                  className={`text-[9.5px] sm:text-[10px] font-mono-tech font-semibold lowercase truncate ${
                    isAudible ? 'text-zinc-100' : 'text-zinc-500 line-through'
                  }`}
                >
                  <span className="sm:hidden">{SHORT_PART_CODES[part.id] ?? part.shortLabel}</span>
                  <span className="hidden sm:inline">
                    {part.id + 1}.{part.shortLabel.toLowerCase()}
                  </span>
                </span>
              </div>
              <div className="hidden sm:flex items-center justify-between text-[8.5px] font-mono-tech text-zinc-400 truncate mt-0.5 w-full">
                <span className="truncate lowercase">{sample?.shortName ?? 'usr'}</span>
                <span>{hitCount}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2x8 = 16 Machined TE Step Pads (100% visible without scrolling) */}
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
              bottomLabel = padMode === 'chord' ? 'chd' : `${note.semi >= 0 ? '+' : ''}${note.semi}`;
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
                ledColor =
                  activePresetId === preset.id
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
                className={`te-pad relative h-[27px] sm:h-[27px] sm:aspect-auto w-full sm:max-h-none rounded-md p-0.5 sm:p-0.5 flex flex-col items-center justify-between transition-transform duration-75 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                  disabled
                    ? 'opacity-25 cursor-not-allowed'
                    : 'cursor-pointer hover:brightness-110 active:scale-[0.95]'
                } ${isPlayhead && padMode === 'sequencer' ? 'ring-1 ring-white' : ''}`}
              >
                <span className="self-start text-[7.5px] sm:text-[9px] font-mono-tech text-zinc-400 leading-none">
                  {topLabel}
                </span>

                {/* Precision circular TE LED indicator */}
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
