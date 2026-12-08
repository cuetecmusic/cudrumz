import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/engine';
import { BUILTIN_SAMPLES } from '../audio/sampleBank';
import { DrumPart, PatternState, SampleDef } from '../audio/types';

interface OledDisplayProps {
  pattern: PatternState;
  selectedPart: DrumPart;
  currentStep: number;
  isPlaying: boolean;
  customSamples: SampleDef[];
  compact?: boolean;
}

export const OledDisplay: React.FC<OledDisplayProps> = ({
  pattern,
  selectedPart,
  currentStep,
  isPlaying,
  customSamples,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(128);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const analyser = audioEngine.analyser;
      if (analyser) {
        analyser.getByteTimeDomainData(dataArray);
        ctx.strokeStyle = '#ff5500';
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
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const allSamples = [...BUILTIN_SAMPLES, ...customSamples];
  const sampleInfo = allSamples.find((s) => s.id === selectedPart.sampleId);
  const cutoffStr =
    selectedPart.filter.cutoff >= 1000
      ? `${(selectedPart.filter.cutoff / 1000).toFixed(1)}k`
      : `${Math.round(selectedPart.filter.cutoff)}Hz`;

  const patNum = pattern.id.replace(/\D/g, '').padStart(2, '0').slice(-2) || '01';

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`te-oled rounded-lg flex flex-col justify-between select-none ${
        compact ? 'px-2.5 py-2 gap-1' : 'px-3 py-2.5 gap-1.5'
      }`}
    >
      {/* Top Vector Telemetry Row */}
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tech text-zinc-400">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white">{pattern.bpm.toFixed(0)} BPM</span>
          <span className="text-[#ff5500] font-semibold">
            {isPlaying && currentStep >= 0 ? String(currentStep + 1).padStart(2, '0') : '--'}/
            {String(pattern.stepCount).padStart(2, '0')}
          </span>
        </div>
        <canvas
          ref={canvasRef}
          width={68}
          height={16}
          className="w-[58px] sm:w-[74px] h-[14px] sm:h-[16px]"
        />
      </div>

      {/* Main High-Contrast Pattern Title */}
      <div className="flex items-baseline justify-between gap-2 border-y border-white/10 py-1">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[10px] font-mono-tech text-[#ff5500] font-semibold">
            #{patNum}
          </span>
          <span className="text-xs sm:text-sm font-medium text-white truncate tracking-tight">
            {pattern.name}
          </span>
        </div>
        <span className="text-[9px] font-mono-tech text-zinc-400 shrink-0">
          SWG {Math.round(pattern.swing * 100)}%
        </span>
      </div>

      {/* Bottom Active Part & Filter */}
      <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono-tech">
        <span className="text-zinc-200 truncate">
          {selectedPart.id + 1}.{selectedPart.shortLabel} ·{' '}
          <span className="text-sky-400">{sampleInfo?.shortName ?? 'USR'}</span>
        </span>
        <span className="text-emerald-400 shrink-0">
          {selectedPart.filter.type === 'lowpass'
            ? 'LP'
            : selectedPart.filter.type === 'highpass'
              ? 'HP'
              : 'BP'}{' '}
          {cutoffStr}
        </span>
      </div>
    </div>
  );
};
