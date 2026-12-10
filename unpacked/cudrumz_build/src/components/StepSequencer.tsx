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
  horizontalSteps?: boolean;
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
  horizontalSteps = false,
  onSelectPart,
  onTriggerPart,
  onToggleStep,
  onJumpStep,
  onLoadPreset,
  onQuickRandomStyle,
  onToggleMute,
}) => {
  const [barPage, setBarPage] = React.useState(0);
  const [followPlayhead, setFollowPlayhead] = React.useState(true);

  const activePart = parts[selectedPartId] ?? parts[0];
  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const anySolo = parts.some((p) => p.solo);

  const totalBars = Math.max(1, Math.min(4, Math.ceil(stepCount / 16)));
  const playingBar = currentStep >= 0 ? Math.min(totalBars - 1, Math.floor(currentStep / 16)) : 0;
  const clampedPage = Math.min(barPage, totalBars - 1);
  const showPaging = stepCount > 16 && (padMode === 'sequencer' || padMode === 'stepJump');
  const displayBar = !showPaging
    ? 0
    : followPlayhead && isPlaying && currentStep >= 0
      ? playingBar
      : clampedPage;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`flex flex-col min-h-0 select-none ${
        horizontalSteps ? 'gap-1 lg:gap-1.5 justify-end' : 'flex-1 gap-1.5 sm:gap-2 justify-end'
      }`}
    >
      {/* 8 Instrument-Pads (Centered Single Row) */}
      <div className="grid grid-cols-8 gap-1 lg:gap-1.5 w-full">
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
              className={`te-key rounded-md px-1.5 transition-colors text-left flex items-center justify-between gap-1 focus-visible:outline-none ${
                horizontalSteps ? 'py-0.5 lg:py-1.5' : 'py-1'
              } ${
                isSelected
                  ? 'ring-1 ring-[#ff5500] bg-[#2a2220]'
                  : 'hover:bg-[#273344]'
              }`}
            >
              <div className="flex items-center gap-1 min-w-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    part.mute
                      ? 'bg-rose-500'
                      : isSelected
                        ? 'bg-[#ff5500] shadow-[0_0_5px_#ff5500]'
                        : hitCount > 0 && isAudible
                          ? 'bg-sky-400'
                          : 'bg-zinc-600'
                  }`}
                />
                <span
                  className={`text-[9px] lg:text-[10px] font-mono-tech font-semibold lowercase truncate ${
                    isAudible ? 'text-zinc-100' : 'text-zinc-500 line-through'
                  }`}
                >
                  {horizontalSteps ? (
                    <>
                      <span className="lg:hidden">{part.id + 1}.{SHORT_PART_CODES[part.id]}</span>
                      <span className="hidden lg:inline">
                        {part.id + 1}.{part.shortLabel.toLowerCase()}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">{SHORT_PART_CODES[part.id] ?? part.shortLabel}</span>
                      <span className="hidden sm:inline">
                        {part.id + 1}.{part.shortLabel.toLowerCase()}
                      </span>
                    </>
                  )}
                </span>
              </div>
              <span
                className={`text-[8px] lg:text-[9px] font-mono-tech text-sky-200/70 shrink-0 ${
                  horizontalSteps ? 'inline' : 'hidden sm:inline'
                }`}
              >
                {horizontalSteps ? (
                  <>
                    <span className="hidden xl:inline mr-1 lowercase text-zinc-400">
                      {sample?.shortName ?? 'usr'}
                    </span>
                    {hitCount}
                  </>
                ) : (
                  hitCount
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* 16 Step-LEDs (with automatic 4-bar paging up to 64 steps) */}
      <div className="te-well rounded-lg p-1 lg:p-1.5 flex flex-col justify-center gap-1">
        {showPaging && (
          <div className="flex items-center justify-between gap-1 px-0.5">
            <div className="flex items-center gap-1">
              <span className="text-[7px] lg:text-[8.5px] font-mono-tech uppercase tracking-wider text-sky-200/60 mr-0.5">
                page
              </span>
              {Array.from({ length: totalBars }, (_, b) => {
                const start = b * 16 + 1;
                const end = Math.min(stepCount, (b + 1) * 16);
                const isViewing = displayBar === b;
                const isPlayBar = isPlaying && currentStep >= 0 && playingBar === b;
                const hasHits = activePart.steps
                  .slice(b * 16, end)
                  .some((s) => s.active);

                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      setBarPage(b);
                      setFollowPlayhead(false);
                    }}
                    className={`te-key h-[14px] lg:h-[17px] px-1.5 rounded flex items-center gap-1 text-[7px] lg:text-[8.5px] font-mono-tech transition-colors ${
                      isViewing
                        ? 'ring-1 ring-[#ff5500] text-white bg-[#2a2220]'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isPlayBar
                          ? 'bg-white shadow-[0_0_6px_#fff]'
                          : hasHits
                            ? 'bg-[#ff5500]'
                            : 'bg-zinc-600'
                      }`}
                    />
                    <span>
                      {String(start).padStart(2, '0')}-{String(end).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setFollowPlayhead((f) => !f)}
              className={`te-key h-[14px] lg:h-[17px] px-1.5 rounded text-[7px] lg:text-[8.5px] font-mono-tech transition-colors ${
                followPlayhead
                  ? 'text-sky-300 ring-1 ring-sky-400'
                  : 'text-zinc-400'
              }`}
            >
              follow
            </button>
          </div>
        )}

        <div
          className={
            horizontalSteps
              ? 'grid grid-cols-16 gap-1 lg:gap-1.5'
              : 'grid grid-cols-8 gap-1 sm:gap-1.5'
          }
        >
          {Array.from({ length: 16 }, (_, idx) => {
            const stepIndex = displayBar * 16 + idx;
            const inLoop = stepIndex < stepCount;
            const isPlayhead = isPlaying && currentStep === stepIndex;

            let ledColor = 'bg-zinc-700/70';
            let topLabel = String(stepIndex + 1).padStart(2, '0');
            let bottomLabel = '';
            let disabled = false;

            if (padMode === 'sequencer' || padMode === 'stepJump') {
              const cell = activePart.steps[stepIndex];
              disabled = !inLoop;
              if (isPlayhead) {
                ledColor = 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]';
              } else if (cell?.active && inLoop) {
                ledColor = cell.accent
                  ? 'bg-amber-400 shadow-[0_0_9px_rgba(251,191,36,0.9)]'
                  : 'bg-[#ff5500] shadow-[0_0_9px_rgba(255,85,0,0.9)]';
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
                    ? 'bg-sky-400 shadow-[0_0_9px_#38bdf8]'
                    : 'bg-[#ff5500] shadow-[0_0_8px_rgba(255,85,0,0.75)]';
              } else {
                const styleItem = QUICK_RANDOM_STYLES[idx - 8];
                topLabel = 'rnd';
                bottomLabel = styleItem.label;
                ledColor = 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]';
              }
            } else if (padMode === 'keyboard' || padMode === 'chord') {
              const note = SCALE_NOTES[idx];
              topLabel = note.label.toLowerCase();
              bottomLabel = padMode === 'chord' ? 'chd' : `${note.semi >= 0 ? '+' : ''}${note.semi}`;
              ledColor = isPlayhead
                ? 'bg-white shadow-[0_0_10px_#fff]'
                : idx === 5
                  ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                  : 'bg-[#ff5500]/85';
            } else if (padMode === 'patternSet') {
              if (idx < FACTORY_PRESETS.length) {
                const preset = FACTORY_PRESETS[idx];
                topLabel = String(idx + 1).padStart(2, '0');
                bottomLabel = preset.name.slice(4, 9).toLowerCase();
                ledColor =
                  activePresetId === preset.id
                    ? 'bg-white shadow-[0_0_10px_#fff]'
                    : 'bg-sky-400 shadow-[0_0_8px_#38bdf8]';
              } else {
                const styleItem =
                  QUICK_RANDOM_STYLES[idx - FACTORY_PRESETS.length] ?? QUICK_RANDOM_STYLES[0];
                topLabel = 'rnd';
                bottomLabel = styleItem.label;
                ledColor = 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]';
              }
            }

            const isBeatMarker = idx % 4 === 0;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (padMode === 'sequencer' && inLoop) {
                    onToggleStep(selectedPartId, stepIndex, true);
                  }
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (disabled) return;
                  if (padMode === 'sequencer') {
                    onToggleStep(selectedPartId, stepIndex, e.shiftKey);
                  } else if (padMode === 'stepJump') {
                    onJumpStep(stepIndex);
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
                      const styleItem =
                        QUICK_RANDOM_STYLES[idx - FACTORY_PRESETS.length] ?? QUICK_RANDOM_STYLES[0];
                      onQuickRandomStyle(styleItem.style);
                    }
                  }
                }}
                className={`te-pad relative w-full rounded-md flex flex-col items-center justify-between transition-transform duration-75 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                  horizontalSteps
                    ? 'h-[28px] lg:h-[48px] p-0.5 lg:p-1'
                    : 'h-[44px] sm:h-auto sm:aspect-square sm:max-h-[72px] p-1 sm:p-1.5'
                } ${
                  disabled
                    ? 'opacity-25 cursor-not-allowed'
                    : 'cursor-pointer hover:brightness-110 active:scale-[0.95]'
                } ${isPlayhead && padMode === 'sequencer' ? 'ring-1 ring-white/90' : ''} ${
                  isBeatMarker && !isPlayhead ? 'border-t border-sky-300/25' : ''
                }`}
              >
                <span className="self-start text-[6.5px] lg:text-[8.5px] font-mono-tech text-zinc-400 leading-none">
                  {topLabel}
                </span>

                <span
                  className={`rounded-full transition-all flex items-center justify-center ${
                    horizontalSteps
                      ? 'w-2.5 h-2.5 lg:w-3.5 lg:h-3.5'
                      : 'w-3 h-3 sm:w-3.5 sm:h-3.5'
                  } ${ledColor}`}
                >
                  <span className="w-1 h-1 rounded-full bg-white/30 pointer-events-none" />
                </span>

                <span className="text-[6px] lg:text-[8px] font-mono-tech text-sky-200/75 leading-none h-2 truncate max-w-full">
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
