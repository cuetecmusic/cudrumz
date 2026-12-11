import React, { useRef, useState } from 'react';
import { XyPadTarget } from '../audio/types';
import { isStagePortraitRotated } from '../audio/viewport';

interface XyKaossPadProps {
  target: XyPadTarget;
  xNorm: number;
  yNorm: number;
  hold: boolean;
  gateArp: boolean;
  compact?: boolean;
  onChange: (x: number, y: number, isDown?: boolean) => void;
  onArpTick?: (x: number, y: number) => void;
}

const TARGET_HINT: Record<XyPadTarget, string> = {
  touchScale: 'scale pitch / filter',
  masterFx: 'master cutoff / res',
  partFilter: 'part cutoff / res',
  delayFx: 'delay time / fdbk',
  loopHpFilter: 'hp filter · cut / res',
  loopLpFilter: 'lp filter · cut / res',
  loopDualFilter: 'hp + lp · cut / res',
  loopFlanger: 'flanger · rate / fdbk',
  loopReverb: 'reverb · wash / size',
  loopFlangerReverb: 'flanger + reverb · xy',
};

export const XyKaossPad: React.FC<XyKaossPadProps> = ({
  target,
  xNorm,
  yNorm,
  hold,
  gateArp,
  compact = false,
  onChange,
  onArpTick,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [isTouching, setIsTouching] = useState(false);
  const baselineRef = useRef<{ x: number; y: number }>({ x: xNorm, y: yNorm });
  const arpTimerRef = useRef<number | null>(null);
  const latestPosRef = useRef<{ x: number; y: number }>({ x: xNorm, y: yNorm });

  const stopArp = () => {
    if (arpTimerRef.current !== null) {
      clearInterval(arpTimerRef.current);
      arpTimerRef.current = null;
    }
  };

  const updateFromClient = (clientX: number, clientY: number, isDown = false) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const isRotated = isStagePortraitRotated();
    const nx = isRotated
      ? Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
      : Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = isRotated
      ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      : Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    latestPosRef.current = { x: nx, y: ny };
    onChange(nx, ny, isDown);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    baselineRef.current = { x: xNorm, y: yNorm };
    setIsTouching(true);
    updateFromClient(e.clientX, e.clientY, true);

    if (gateArp && onArpTick) {
      stopArp();
      arpTimerRef.current = window.setInterval(() => {
        onArpTick(latestPosRef.current.x, latestPosRef.current.y);
      }, 115);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTouching) return;
    updateFromClient(e.clientX, e.clientY, false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTouching) return;
    setIsTouching(false);
    stopArp();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!hold) {
      onChange(baselineRef.current.x, baselineRef.current.y, false);
    }
  };

  const isFlanger =
    target === 'loopFlanger' || target === 'loopFlangerReverb' || target === 'loopHpFilter';
  const isReverb = target === 'loopReverb';
  const isLoopFilter =
    target === 'loopHpFilter' || target === 'loopLpFilter' || target === 'loopDualFilter';

  const lineClass = isFlanger
    ? 'bg-sky-400/50'
    : isReverb
      ? 'bg-emerald-400/50'
      : 'bg-[#ff5500]/45';

  const orbClass = isFlanger
    ? isTouching
      ? 'bg-sky-400 ring-4 ring-sky-400/25 scale-125'
      : 'bg-white/90 ring-2 ring-sky-400/80'
    : isReverb
      ? isTouching
        ? 'bg-emerald-400 ring-4 ring-emerald-400/25 scale-125'
        : 'bg-white/90 ring-2 ring-emerald-400/80'
      : isTouching
        ? 'bg-[#ff5500] ring-4 ring-[#ff5500]/25 scale-125'
        : 'bg-white/90 ring-2 ring-[#ff5500]/80';

  return (
    <div
      className="te-well rounded-lg p-1 h-full min-h-0 flex flex-col select-none overflow-hidden"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={padRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none' }}
        className={`relative w-full flex-1 min-h-0 rounded-md te-oled cursor-crosshair overflow-hidden select-none ${
          isFlanger
            ? 'ring-1 ring-sky-400/45'
            : isReverb
              ? 'ring-1 ring-emerald-400/45'
              : isLoopFilter
                ? 'ring-1 ring-[#ff5500]/55'
                : ''
        } ${compact ? '' : 'min-h-[120px]'}`}
      >
        {/* Minimal dot matrix grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage: 'radial-gradient(rgba(186,218,255,0.42) 1px, transparent 1px)',
            backgroundSize: '12px 12px',
          }}
        />

        {/* Subtle center calibration cross */}
        <div className="absolute inset-y-0 left-1/2 w-px bg-sky-200/[0.06] pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-sky-200/[0.06] pointer-events-none" />

        {(isTouching || hold || isLoopFilter || isFlanger || isReverb) && (
          <>
            <div
              className={`absolute top-0 bottom-0 w-px pointer-events-none ${lineClass}`}
              style={{ left: `${xNorm * 100}%` }}
            />
            <div
              className={`absolute left-0 right-0 h-px pointer-events-none ${lineClass}`}
              style={{ top: `${(1 - yNorm) * 100}%` }}
            />
            <div
              className={`absolute w-3 h-3 -ml-[6px] -mt-[6px] rounded-full pointer-events-none transition-transform duration-75 ${orbClass}`}
              style={{ left: `${xNorm * 100}%`, top: `${(1 - yNorm) * 100}%` }}
            />
          </>
        )}

        <div className="absolute top-1 left-1.5 right-1.5 flex items-center justify-between text-[8px] font-mono-tech pointer-events-none">
          <span
            className={`truncate ${
              isFlanger
                ? 'text-sky-300'
                : isReverb
                  ? 'text-emerald-300'
                  : isLoopFilter
                    ? 'text-[#ff7a33]'
                    : 'text-sky-200/75'
            }`}
          >
            {TARGET_HINT[target]}
          </span>
          {gateArp && <span className="text-[#ff5500] font-semibold shrink-0 ml-1">arp</span>}
        </div>
        <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[8px] font-mono-tech text-zinc-400 pointer-events-none">
          <span>x:{Math.round(xNorm * 100)}</span>
          <span>y:{Math.round(yNorm * 100)}</span>
        </div>
      </div>
    </div>
  );
};
