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
      } else if (active === 'bitcrush') {
        const crushAmt = fx.bitcrush.amount;
        const levels = Math.max(2, Math.round(7 - crushAmt * 5));
        for (let i = 0; i < 14; i++) {
          const raw = Math.sin(phase * 1.8 + i * 0.55) * 0.5 + 0.5;
          const stepped = Math.round(raw * levels) / levels;
          const barH = Math.max(2.5, (stepped * 16 * h) / 24);
          const x = ((8 + i * 12) / 180) * w;
          const barW = (8 / 180) * w;
          ctx.globalAlpha = enabled ? 0.4 + stepped * 0.6 : 0.25;
          ctx.fillStyle = i % 3 === 0 ? '#ff5500' : '#fbbf24';
          ctx.fillRect(x, h - 2 - barH, barW, barH);
        }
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
  }, [isPlaying, ifxOn, effects.activeIfx, effects.delay.mix, effects.delay.time, effects.delay.feedback, effects.reverb.decay, effects.reverb.mix, effects.bitcrush.amount, effects.chorus.rate, effects.chorus.mix]);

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
              ? active === 'bitcrush'
                ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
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
