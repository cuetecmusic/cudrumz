import React, { useEffect, useState } from 'react';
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
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const speed = isPlaying ? 2.4 : 0.7;
      setPhase((p) => (p + dt * speed) % (Math.PI * 20));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const active = effects.activeIfx;
  const beatPulse = isPlaying && currentStep >= 0 ? (currentStep % 4 === 0 ? 1 : 0.55) : 0.3;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`te-oled rounded-md flex items-center justify-between select-none overflow-hidden w-full ${
        compact ? 'px-1.5 py-0.5 gap-1 h-[26px]' : 'px-2 py-1 gap-2 h-[34px]'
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

      {/* Cute TE-style reactive SVG animation per FX type */}
      <svg viewBox="0 0 180 24" className="flex-1 h-[20px] max-w-[190px]">
        {active === 'delay' &&
          [0, 1, 2, 3, 4, 5].map((i) => {
            const spacing = 14 + effects.delay.time * 22;
            const x = 14 + i * Math.min(27, spacing);
            const bounce = Math.abs(Math.sin(phase * 1.4 - i * 0.55));
            const r = Math.max(1.5, (5.5 - i * 0.72) * (0.45 + effects.delay.mix * 0.65));
            const opacity = Math.max(0.15, (1 - i * 0.14) * (ifxOn ? 1 : 0.3));
            return (
              <circle
                key={i}
                cx={x}
                cy={18 - bounce * 11 * (0.4 + effects.delay.feedback * 0.6)}
                r={r}
                fill={i === 0 ? '#ff5500' : '#38bdf8'}
                opacity={opacity}
              />
            );
          })}

        {active === 'reverb' &&
          [0, 1, 2, 3].map((i) => {
            const prog = ((phase * 0.35 + i * 0.25) % 1);
            const rx = 18 + prog * (38 + effects.reverb.decay * 12);
            const ry = 3 + prog * 7.5;
            const opacity = (1 - prog) * (0.35 + effects.reverb.mix * 0.65) * (ifxOn ? 1 : 0.3);
            return (
              <ellipse
                key={i}
                cx="90"
                cy="12"
                rx={rx}
                ry={ry}
                fill="none"
                stroke={i % 2 === 0 ? '#34d399' : '#38bdf8'}
                strokeWidth="1.3"
                opacity={opacity}
              />
            );
          })}

        {active === 'bitcrush' &&
          Array.from({ length: 14 }, (_, i) => {
            const crushAmt = effects.bitcrush.amount;
            const raw = Math.sin(phase * 1.8 + i * 0.55) * 0.5 + 0.5;
            const levels = Math.max(2, Math.round(7 - crushAmt * 5));
            const stepped = Math.round(raw * levels) / levels;
            const h = Math.max(3, Math.round(stepped * 16));
            return (
              <rect
                key={i}
                x={8 + i * 12}
                y={20 - h}
                width="8"
                height={h}
                rx="1"
                fill={i % 3 === 0 ? '#ff5500' : '#fbbf24'}
                opacity={ifxOn ? 0.4 + stepped * 0.6 : 0.25}
              />
            );
          })}

        {active === 'chorus' && (
          <>
            <path
              d={Array.from({ length: 24 }, (_, i) => {
                const x = 6 + i * 7.4;
                const y =
                  12 +
                  Math.sin(i * 0.45 + phase * (0.6 + effects.chorus.rate * 0.25)) *
                    (3 + effects.chorus.mix * 6);
                return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
              }).join(' ')}
              fill="none"
              stroke="#34d399"
              strokeWidth="1.5"
              opacity={ifxOn ? 0.95 : 0.3}
            />
            <path
              d={Array.from({ length: 24 }, (_, i) => {
                const x = 6 + i * 7.4;
                const y =
                  12 +
                  Math.sin(i * 0.45 - phase * (0.6 + effects.chorus.rate * 0.25) + 1.4) *
                    (3 + effects.chorus.mix * 6);
                return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
              }).join(' ')}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.3"
              opacity={ifxOn ? 0.8 : 0.25}
            />
          </>
        )}
      </svg>

      {!compact && (
        <span className="text-[8.5px] font-mono-tech text-zinc-400 shrink-0">
          {isPlaying ? 'live' : 'idle'}
        </span>
      )}
    </div>
  );
};
