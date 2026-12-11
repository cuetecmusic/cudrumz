import React, { useEffect, useRef } from 'react';
import { EffectsState } from '../audio/types';

interface FxVisualizerProps {
  effects: EffectsState;
  isPlaying: boolean;
  currentStep: number;
  ifxOn: boolean;
  compact?: boolean;
}

export const FxVisualizer: React.FC<FxVisualizerProps> = ({
  effects,
  isPlaying,
  currentStep,
  ifxOn,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0);
  const stateRef = useRef({ effects, isPlaying, ifxOn });
  stateRef.current = { effects, isPlaying, ifxOn };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFrame = (phase: number) => {
      const { effects: fx, ifxOn: enabled } = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const active = fx.activeIfx;

      if (active === 'delay') {
        const spacing = 14 + fx.delay.time * 22;
        for (let i = 0; i < 6; i++) {
          const x = ((14 + i * Math.min(27, spacing)) / 180) * w;
          const bounce = Math.abs(Math.sin(phase * 1.4 - i * 0.55));
          const r = Math.max(1.4, (4.8 - i * 0.65) * (0.45 + fx.delay.mix * 0.65));
          const cy = ((18 - bounce * 11 * (0.4 + fx.delay.feedback * 0.6)) / 24) * h;
          ctx.globalAlpha = Math.max(0.15, (1 - i * 0.14) * (enabled ? 1 : 0.3));
          ctx.fillStyle = i === 0 ? '#ff5500' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(x, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (active === 'reverb') {
        for (let i = 0; i < 4; i++) {
          const prog = (phase * 0.35 + i * 0.25) % 1;
          const rx = ((18 + prog * (38 + fx.reverb.decay * 12)) / 180) * w;
          const ry = ((3 + prog * 7.5) / 24) * h;
          ctx.globalAlpha = (1 - prog) * (0.35 + fx.reverb.mix * 0.65) * (enabled ? 1 : 0.3);
          ctx.strokeStyle = i % 2 === 0 ? '#34d399' : '#38bdf8';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.ellipse(w * 0.5, h * 0.5, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (active === 'filter') {
        const isHp = fx.masterFilter.type === 'highpass';
        const normCut = Math.max(
          0,
          Math.min(1, Math.log(Math.max(80, fx.masterFilter.cutoff) / 80) / Math.log(18000 / 80))
        );
        const cutX = (14 + normCut * 152) * (w / 180);
        const resBoost = Math.min(8, (fx.masterFilter.resonance - 0.5) * 0.65);

        ctx.globalAlpha = enabled ? 0.92 : 0.35;
        ctx.strokeStyle = isHp ? '#38bdf8' : '#ff5500';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
          const px = (i / 28) * w;
          const dist = (px - cutX) / (w * 0.14);
          let level = 0.52;
          if (isHp) {
            level = px < cutX ? Math.max(0.08, 0.52 - Math.abs(dist) * 0.24) : 0.52;
          } else {
            level = px > cutX ? Math.max(0.08, 0.52 - Math.abs(dist) * 0.24) : 0.52;
          }
          const peak = Math.exp(-dist * dist * 1.8) * (resBoost / 12);
          const wobble = Math.sin(phase * 1.5 + i * 0.25) * (isPlaying ? 0.03 : 0);
          const py = h - Math.max(2, Math.min(h - 2, (level + peak + wobble) * h));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle = isHp ? '#38bdf8' : '#ff5500';
        ctx.beginPath();
        ctx.arc(cutX, h * 0.45, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const amp = 3 + fx.chorus.mix * 6;
        const rate = 0.6 + fx.chorus.rate * 0.25;
        for (let wave = 0; wave < 2; wave++) {
          ctx.globalAlpha = enabled ? (wave === 0 ? 0.95 : 0.78) : 0.28;
          ctx.strokeStyle = wave === 0 ? '#34d399' : '#38bdf8';
          ctx.lineWidth = wave === 0 ? 1.4 : 1.2;
          ctx.beginPath();
          for (let i = 0; i < 20; i++) {
            const x = ((6 + i * 8.8) / 180) * w;
            const arg = wave === 0 ? i * 0.45 + phase * rate : i * 0.45 - phase * rate + 1.4;
            const y = ((12 + Math.sin(arg) * amp) / 24) * h;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    // Draw once immediately when idle (0% continuous CPU when paused)
    drawFrame(phaseRef.current);

    if (!isPlaying) return;

    let rafId = 0;
    let last = performance.now();
    let accum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      accum += dt;
      // Throttle visual canvas updates to ~30fps to preserve audio thread headroom
      if (accum >= 0.032) {
        phaseRef.current = (phaseRef.current + accum * 2.4) % (Math.PI * 20);
        drawFrame(phaseRef.current);
        accum = 0;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, ifxOn, effects.activeIfx, effects.delay.mix, effects.delay.time, effects.delay.feedback, effects.reverb.decay, effects.reverb.mix, effects.masterFilter.type, effects.masterFilter.cutoff, effects.masterFilter.resonance, effects.chorus.rate, effects.chorus.mix]);

  const active = effects.activeIfx;
  const beatPulse = isPlaying && currentStep >= 0 ? (currentStep % 4 === 0 ? 1 : 0.55) : 0.3;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`te-oled rounded-md flex items-center justify-between select-none overflow-hidden w-full shrink-0 ${
        compact ? 'px-1.5 py-0.5 gap-1 h-[18px] lg:h-[24px]' : 'px-2 py-1 gap-2 h-[34px]'
      }`}
    >
      <div className="flex items-center gap-1 shrink-0">
        <span
          className={`w-1.5 h-1.5 rounded-full transition-transform ${
            ifxOn
              ? active === 'filter'
                ? effects.masterFilter.type === 'highpass'
                  ? 'bg-sky-400 shadow-[0_0_6px_#38bdf8]'
                  : 'bg-[#ff5500] shadow-[0_0_6px_#ff5500]'
                : active === 'chorus'
                  ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                  : 'bg-[#ff5500] shadow-[0_0_6px_#ff5500]'
              : 'bg-zinc-600'
          }`}
          style={{ transform: `scale(${0.85 + beatPulse * 0.35})` }}
        />
        {!compact && (
          <span className="text-[9px] font-mono-tech lowercase text-zinc-300">
            {active}
          </span>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={180}
        height={24}
        className="flex-1 h-[18px] lg:h-[20px] max-w-[190px]"
      />

      {!compact && (
        <span className="text-[8.5px] font-mono-tech text-zinc-400 shrink-0">
          {isPlaying ? 'live' : 'idle'}
        </span>
      )}
    </div>
  );
};
