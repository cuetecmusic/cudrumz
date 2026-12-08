import React, { useRef, useState } from 'react';
import { XyPadTarget } from '../audio/types';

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
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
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

  return (
    <div
      className="te-well rounded-lg p-1.5 h-full flex flex-col select-none"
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
        className={`relative w-full flex-1 rounded bg-[#08090c] border border-white/10 cursor-crosshair overflow-hidden select-none ${
          compact ? 'min-h-[92px]' : 'min-h-[140px]'
        }`}
      >
        {/* Minimal dot matrix grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />

        {(isTouching || hold) && (
          <>
            <div
              className="absolute top-0 bottom-0 w-px bg-[#ff5500]/40 pointer-events-none"
              style={{ left: `${xNorm * 100}%` }}
            />
            <div
              className="absolute left-0 right-0 h-px bg-[#ff5500]/40 pointer-events-none"
              style={{ top: `${(1 - yNorm) * 100}%` }}
            />
            <div
              className={`absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full pointer-events-none transition-transform duration-75 ${
                isTouching
                  ? 'bg-[#ff5500] ring-4 ring-[#ff5500]/25 scale-125'
                  : 'bg-white/80 ring-2 ring-[#ff5500]/70'
              }`}
              style={{ left: `${xNorm * 100}%`, top: `${(1 - yNorm) * 100}%` }}
            />
          </>
        )}

        <div className="absolute top-1.5 left-2 right-2 flex items-center justify-between text-[8.5px] font-mono-tech text-zinc-400 pointer-events-none">
          <span>{TARGET_HINT[target]}</span>
          {gateArp && <span className="text-[#ff5500] font-semibold">arp</span>}
        </div>
        <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[8.5px] font-mono-tech text-zinc-500 pointer-events-none">
          <span>x:{Math.round(xNorm * 100)}</span>
          <span>y:{Math.round(yNorm * 100)}</span>
        </div>
      </div>
    </div>
  );
};
