import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/engine';
import { BUILTIN_SAMPLES } from '../audio/sampleBank';
import { DrumPart, PatternState, RecordPhase, SampleDef } from '../audio/types';

interface OledDisplayProps {
  pattern: PatternState;
  selectedPart: DrumPart;
  currentStep: number;
  isPlaying: boolean;
  customSamples: SampleDef[];
  recordPhase?: RecordPhase;
  countInBeat?: number;
  hasRecordedTake?: boolean;
  onOpenPresets?: () => void;
}

export const OledDisplay: React.FC<OledDisplayProps> = ({
  pattern,
  selectedPart,
  currentStep,
  isPlaying,
  customSamples,
  recordPhase = 'idle',
  countInBeat = 0,
  hasRecordedTake = false,
  onOpenPresets,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(128);

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const analyser = audioEngine.analyser;
      if (analyser && isPlaying) {
        analyser.getByteTimeDomainData(dataArray);
        ctx.strokeStyle = recordPhase === 'recording' ? '#f43f5e' : '#ff5500';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const sliceWidth = w / dataArray.length;
        let x = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = dataArray[i] / 128.0;
          const y = (v * h) / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      }
    };

    drawFrame();
    if (!isPlaying) return;

    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (now - last >= 32) {
        last = now;
        drawFrame();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, recordPhase]);

  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const sampleInfo = allSamples.find((s) => s.id === selectedPart.sampleId);
  const cutoffStr =
    selectedPart.filter.cutoff >= 1000
      ? `${(selectedPart.filter.cutoff / 1000).toFixed(1)}k`
      : `${Math.round(selectedPart.filter.cutoff)}Hz`;

  const patNum = pattern.id.replace(/\D/g, '').padStart(2, '0').slice(-2) || '01';

  return (
    <div
      onClick={onOpenPresets}
      onContextMenu={(e) => e.preventDefault()}
      title={onOpenPresets ? 'Tap to browse all presets' : undefined}
      className={`te-oled rounded-lg flex flex-col justify-between select-none shrink-0 px-2 py-1 gap-0.5 ${
        onOpenPresets ? 'cursor-pointer hover:brightness-110 transition-[filter]' : ''
      }`}
    >
      {/* Top Vector Telemetry Row */}
      <div className="flex items-center justify-between gap-1.5 text-[9px] lg:text-[9.5px] font-mono-tech text-zinc-400 leading-none">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-white">{pattern.bpm.toFixed(0)} BPM</span>
          {recordPhase === 'count-in' ? (
            <span className="text-amber-400 font-semibold animate-pulse">
              CNT {Math.max(1, countInBeat)}/4
            </span>
          ) : recordPhase === 'recording' ? (
            <span className="text-rose-400 font-semibold">
              REC {currentStep >= 0 ? String(currentStep + 1).padStart(2, '0') : '01'}/
              {String(pattern.stepCount).padStart(2, '0')}
            </span>
          ) : (
            <span className="text-[#ff5500] font-semibold">
              {isPlaying && currentStep >= 0 ? String(currentStep + 1).padStart(2, '0') : '--'}/
              {String(pattern.stepCount).padStart(2, '0')}
            </span>
          )}
          {recordPhase === 'idle' && hasRecordedTake && (
            <span className="text-rose-400 font-semibold">WAV●</span>
          )}
        </div>
        <canvas
          ref={canvasRef}
          width={68}
          height={16}
          className="w-[48px] sm:w-[68px] h-[12px] sm:h-[14px]"
        />
      </div>

      {/* Main High-Contrast Pattern Title */}
      <div className="flex items-baseline justify-between gap-1.5 border-y border-white/10 py-0.5">
        <div className="flex items-baseline gap-1 min-w-0">
          <span className="text-[9.5px] font-mono-tech text-[#ff5500] font-semibold">
            #{patNum}
          </span>
          <span className="text-[11px] lg:text-sm font-medium text-white truncate tracking-tight leading-tight">
            {pattern.name}
          </span>
        </div>
        <span className="text-[8.5px] font-mono-tech text-zinc-400 shrink-0">
          SWG {Math.round(pattern.swing * 100)}%
        </span>
      </div>

      {/* Bottom Active Part & Filter */}
      <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono-tech">
        <span className="text-zinc-200 truncate">
          {selectedPart.id + 1}.{selectedPart.shortLabel} ·{' '}
          <span className="text-sky-400">{sampleInfo?.shortName ?? 'USR'}</span>
        </span>
        <span className="text-emerald-400 shrink-0">LP {cutoffStr}</span>
      </div>
    </div>
  );
};
