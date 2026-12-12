import React from 'react';
import { BUILTIN_SAMPLES } from '../audio/sampleBank';
import { DrumPart, SampleDef, SkinId } from '../audio/types';

interface StepSequencerProps {
  parts: DrumPart[];
  stepCount: number;
  currentStep: number;
  isPlaying: boolean;
  selectedPartId: number;
  customSamples: SampleDef[];
  skin: SkinId;
  probMode: boolean;
  onSelectPart: (partId: number) => void;
  onTriggerPart: (partId: number) => void;
  onToggleStep: (partId: number, stepIndex: number, accentMode?: boolean) => void;
  onCycleStepProbability: (partId: number, stepIndex: number) => void;
  onToggleMute: (partId: number) => void;
  onToggleSolo: (partId: number) => void;
}

const SHORT_PART_CODES = ['bd', 'sd', 'cp', 'ch', 'oh', 'tm', 'pc', 'sy'];

export const StepSequencer: React.FC<StepSequencerProps> = ({
  parts,
  stepCount,
  currentStep,
  isPlaying,
  selectedPartId,
  customSamples,
  skin,
  probMode,
  onSelectPart,
  onTriggerPart,
  onToggleStep,
  onCycleStepProbability,
  onToggleMute,
  onToggleSolo,
}) => {
  const [barPage, setBarPage] = React.useState(0);
  const [followPlayhead, setFollowPlayhead] = React.useState(true);

  const isLightSkin = skin === 'cream';
  const activePart = parts[selectedPartId] ?? parts[0];
  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const anySolo = parts.some((p) => p.solo);

  const totalBars = Math.max(1, Math.min(4, Math.ceil(stepCount / 16)));
  const playingBar = currentStep >= 0 ? Math.min(totalBars - 1, Math.floor(currentStep / 16)) : 0;
  const clampedPage = Math.min(barPage, totalBars - 1);
  const showPaging = stepCount > 16;
  const displayBar = !showPaging
    ? 0
    : followPlayhead && isPlaying && currentStep >= 0
      ? playingBar
      : clampedPage;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="flex flex-col min-h-0 select-none gap-1 lg:gap-1.5 justify-end"
    >
      {/* 8 Instrument-Pads (Centered Single Row with Mute & Solo) */}
      <div className="grid grid-cols-8 gap-1 lg:gap-1.5 w-full">
        {parts.map((part) => {
          const isSelected = part.id === selectedPartId;
          const isAudible = anySolo ? part.solo : !part.mute;
          const sample = allSamples.find((s) => s.id === part.sampleId);
          const hitCount = part.steps.slice(0, stepCount).filter((s) => s.active).length;

          return (
            <div
              key={part.id}
              onContextMenu={(e) => {
                e.preventDefault();
                onToggleMute(part.id);
              }}
              className={`te-key cu-inst-pad-h rounded-md p-0.5 lg:p-1 transition-colors flex flex-col justify-between gap-0.5 lg:gap-1 overflow-hidden ${
                isSelected
                  ? isLightSkin
                    ? 'ring-1 ring-[#ff5500] brightness-95'
                    : 'ring-1 ring-[#ff5500] brightness-110'
                  : 'hover:brightness-105'
              }`}
            >
              <button
                type="button"
                onPointerDown={(e) => {
                  if (e.button === 2) return;
                  e.preventDefault();
                  onSelectPart(part.id);
                  onTriggerPart(part.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPart(part.id);
                    onTriggerPart(part.id);
                  }
                }}
                title={`${part.name} (${sample?.name ?? 'Sample'})`}
                className="w-full flex-1 min-h-0 flex items-center justify-between gap-0.5 px-1 text-left cursor-pointer active:scale-[0.97] transition-transform focus-visible:outline-none"
              >
                <div className="flex items-center gap-0.5 lg:gap-1 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      part.mute
                        ? 'bg-rose-500'
                        : part.solo
                          ? 'bg-amber-400 shadow-[0_0_5px_#fbbf24]'
                          : isSelected
                            ? 'bg-[#ff5500] shadow-[0_0_5px_#ff5500]'
                            : hitCount > 0 && isAudible
                              ? 'bg-sky-500'
                              : isLightSkin
                                ? 'bg-slate-400'
                                : 'bg-zinc-600'
                    }`}
                  />
                  <span
                    className={`text-[9px] lg:text-[10.5px] font-mono-tech font-semibold lowercase truncate leading-none ${
                      isAudible ? 'cu-text-primary' : 'cu-text-subtle line-through opacity-55'
                    }`}
                  >
                    <span className="cu-hide-tablet">
                      {part.id + 1}.{SHORT_PART_CODES[part.id]}
                    </span>
                    <span className="cu-show-tablet">
                      {part.id + 1}.{part.shortLabel.toLowerCase()}
                    </span>
                  </span>
                </div>
                <span className="text-[8.5px] lg:text-[9.5px] font-mono-tech cu-text-muted shrink-0 leading-none">
                  <span className="hidden xl:inline mr-1 lowercase cu-text-subtle">
                    {sample?.shortName ?? 'usr'}
                  </span>
                  {hitCount}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-0.5 lg:gap-1 w-full cu-ms-h shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMute(part.id);
                  }}
                  aria-label={`Mute ${part.name}`}
                  aria-pressed={part.mute}
                  title={`Mute ${part.name}`}
                  className={`h-full rounded-[3px] text-[7.5px] lg:text-[9px] font-mono-tech font-semibold uppercase leading-none flex items-center justify-center cursor-pointer transition-colors ${
                    part.mute
                      ? isLightSkin
                        ? 'bg-rose-500/20 text-rose-700 ring-1 ring-rose-600'
                        : 'bg-rose-950/75 text-rose-300 ring-1 ring-rose-500'
                      : isLightSkin
                        ? 'bg-black/5 text-slate-600 hover:bg-black/10'
                        : 'bg-white/[0.07] text-zinc-300 hover:bg-white/15'
                  }`}
                >
                  m
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSolo(part.id);
                  }}
                  aria-label={`Solo ${part.name}`}
                  aria-pressed={part.solo}
                  title={`Solo ${part.name}`}
                  className={`h-full rounded-[3px] text-[7.5px] lg:text-[9px] font-mono-tech font-semibold uppercase leading-none flex items-center justify-center cursor-pointer transition-colors ${
                    part.solo
                      ? isLightSkin
                        ? 'bg-amber-400/30 text-amber-800 ring-1 ring-amber-600'
                        : 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400'
                      : isLightSkin
                        ? 'bg-black/5 text-slate-600 hover:bg-black/10'
                        : 'bg-white/[0.07] text-zinc-300 hover:bg-white/15'
                  }`}
                >
                  s
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 16 Step-LEDs (with automatic 4-bar paging up to 64 steps) */}
      <div
        className={`te-well rounded-lg p-1 lg:p-1.5 flex flex-col justify-center gap-1 ${
          probMode ? 'ring-1 ring-sky-400/60' : ''
        }`}
      >
        {showPaging && (
          <div className="flex items-center justify-between gap-1 px-0.5">
            <div className="flex items-center gap-1">
              <span className="text-[7px] lg:text-[8.5px] font-mono-tech uppercase tracking-wider cu-text-muted mr-0.5">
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
                        ? 'ring-1 ring-[#ff5500] cu-text-primary font-semibold'
                        : 'cu-text-subtle'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isPlayBar
                          ? 'bg-[#ff5500] shadow-[0_0_6px_#ff5500]'
                          : hasHits
                            ? 'bg-[#ff5500]/80'
                            : isLightSkin
                              ? 'bg-slate-400'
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
                  ? isLightSkin
                    ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                    : 'text-sky-300 ring-1 ring-sky-400'
                  : 'cu-text-subtle'
              }`}
            >
              follow
            </button>
          </div>
        )}

        <div className="grid grid-cols-16 gap-1 lg:gap-1.5">
          {Array.from({ length: 16 }, (_, idx) => {
            const stepIndex = displayBar * 16 + idx;
            const inLoop = stepIndex < stepCount;
            const isPlayhead = isPlaying && currentStep === stepIndex;
            const cell = activePart.steps[stepIndex];
            const disabled = !inLoop;
            const prob = cell?.probability ?? 1;
            const hasProb = Boolean(cell?.active && inLoop && prob < 0.999);

            let ledColor = isLightSkin ? 'bg-slate-400/65' : 'bg-zinc-700/70';
            if (isPlayhead) {
              ledColor = isLightSkin
                ? 'bg-[#ff5500] ring-2 ring-slate-900 shadow-[0_0_10px_rgba(255,85,0,0.9)]'
                : 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]';
            } else if (cell?.active && inLoop) {
              const probFade = !hasProb
                ? ''
                : prob <= 0.26
                  ? 'opacity-55 ring-1 ring-sky-400/85'
                  : prob <= 0.51
                    ? 'opacity-75 ring-1 ring-sky-400/85'
                    : 'opacity-90 ring-1 ring-sky-400/85';
              ledColor = cell.accent
                ? `bg-amber-400 shadow-[0_0_9px_rgba(251,191,36,0.9)] ${probFade}`
                : `bg-[#ff5500] shadow-[0_0_9px_rgba(255,85,0,0.9)] ${probFade}`;
            }

            const topLabel = String(stepIndex + 1).padStart(2, '0');
            const bottomLabel = hasProb
              ? `${Math.round(prob * 100)}%${cell?.accent ? '!' : ''}`
              : cell?.accent
                ? 'acc'
                : '';
            const isBeatMarker = idx % 4 === 0;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (inLoop) {
                    if (probMode) {
                      onCycleStepProbability(selectedPartId, stepIndex);
                    } else {
                      onToggleStep(selectedPartId, stepIndex, true);
                    }
                  }
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (disabled) return;
                  if (probMode || e.altKey) {
                    onCycleStepProbability(selectedPartId, stepIndex);
                  } else {
                    onToggleStep(selectedPartId, stepIndex, e.shiftKey);
                  }
                }}
                className={`te-pad cu-pad-h p-0.5 lg:p-1 relative w-full rounded-md flex flex-col items-center justify-between transition-transform duration-75 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                  disabled
                    ? 'opacity-25 cursor-not-allowed'
                    : 'cursor-pointer hover:brightness-105 active:scale-[0.95]'
                } ${isPlayhead ? (isLightSkin ? 'ring-2 ring-slate-800' : 'ring-1 ring-white/90') : ''} ${
                  isBeatMarker && !isPlayhead
                    ? isLightSkin
                      ? 'border-t-2 border-slate-500/45'
                      : 'border-t border-sky-300/25'
                    : ''
                }`}
              >
                <span className="self-start text-[6.5px] lg:text-[8.5px] font-mono-tech cu-text-subtle leading-none">
                  {topLabel}
                </span>

                <span className={`w-2.5 h-2.5 lg:w-3.5 lg:h-3.5 rounded-full transition-all flex items-center justify-center ${ledColor}`}>
                  <span className="w-1 h-1 rounded-full bg-white/40 pointer-events-none" />
                </span>

                <span
                  className={`text-[6px] lg:text-[8px] font-mono-tech leading-none h-2 truncate max-w-full ${
                    hasProb
                      ? isLightSkin
                        ? 'text-sky-700 font-semibold'
                        : 'text-sky-300 font-semibold'
                      : isLightSkin
                        ? 'text-amber-700 font-semibold'
                        : 'text-sky-200/75'
                  }`}
                >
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
