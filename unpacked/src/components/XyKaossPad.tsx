import React, { useMemo, useRef, useState } from 'react';
import { FilterType, XyPadTarget } from '../audio/types';
import { isStagePortraitRotated } from '../audio/viewport';

interface XyKaossPadProps {
  target: XyPadTarget;
  xNorm: number;
  yNorm: number;
  hold: boolean;
  gateArp: boolean;
  masterFilterType?: FilterType;
  onChange: (x: number, y: number, isDown?: boolean) => void;
  onArpTick?: (x: number, y: number) => void;
}

interface TargetMeta {
  badge: string;
  axes: string;
  tone: 'orange' | 'sky' | 'emerald' | 'amber';
}

function getTargetMeta(target: XyPadTarget, masterFilterType: FilterType): TargetMeta {
  switch (target) {
    case 'ifxDelay':
      return { badge: 'fx · delay', axes: 'x:time · y:fdbk', tone: 'amber' };
    case 'ifxReverb':
      return { badge: 'fx · reverb', axes: 'x:mix · y:decay', tone: 'emerald' };
    case 'ifxFilter':
      return {
        badge: `fx · ${masterFilterType === 'highpass' ? 'hp filter' : 'lp filter'}`,
        axes: 'x:cut · y:reso',
        tone: masterFilterType === 'highpass' ? 'sky' : 'orange',
      };
    case 'ifxChorus':
      return { badge: 'fx · chorus', axes: 'x:rate · y:mix', tone: 'emerald' };
    case 'touchScale':
      return { badge: 'scale', axes: 'x:note · y:cut', tone: 'orange' };
    case 'masterFx':
      return { badge: 'm.fx', axes: 'x:cut · y:reso', tone: 'orange' };
    case 'loopHpFilter':
      return { badge: 'loop · hp', axes: 'x:cut · y:reso', tone: 'sky' };
    case 'loopLpFilter':
      return { badge: 'loop · lp', axes: 'x:cut · y:reso', tone: 'orange' };
    case 'loopDualFilter':
      return { badge: 'loop · hp+lp', axes: 'x:cut · y:reso', tone: 'orange' };
    case 'loopDelay':
      return { badge: 'loop · delay', axes: 'x:time · y:fdbk', tone: 'amber' };
    case 'loopFlanger':
      return { badge: 'loop · flanger', axes: 'x:rate · y:fdbk', tone: 'sky' };
    case 'loopReverb':
      return { badge: 'loop · reverb', axes: 'x:wash · y:size', tone: 'emerald' };
    case 'loopFlangerReverb':
      return { badge: 'loop · flg+rev', axes: 'xy live mod', tone: 'sky' };
  }
}

export const XyKaossPad: React.FC<XyKaossPadProps> = ({
  target,
  xNorm,
  yNorm,
  hold,
  gateArp,
  masterFilterType = 'lowpass',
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

  const meta = getTargetMeta(target, masterFilterType);
  const isIfxMode =
    target === 'ifxDelay' ||
    target === 'ifxReverb' ||
    target === 'ifxFilter' ||
    target === 'ifxChorus';
  const isLoopMod = target.startsWith('loop');

  const toneClasses = {
    orange: {
      ring: 'ring-1 ring-[#ff5500]/55',
      line: 'bg-[#ff5500]/45',
      orb: isTouching
        ? 'bg-[#ff5500] ring-4 ring-[#ff5500]/25 scale-125'
        : 'bg-white/95 ring-2 ring-[#ff5500]/85',
      badge: 'bg-[#ff5500]/20 text-[#ff8b52] border-[#ff5500]/45',
      stroke: '#ff6a24',
    },
    sky: {
      ring: 'ring-1 ring-sky-400/50',
      line: 'bg-sky-400/50',
      orb: isTouching
        ? 'bg-sky-400 ring-4 ring-sky-400/25 scale-125'
        : 'bg-white/95 ring-2 ring-sky-400/85',
      badge: 'bg-sky-500/20 text-sky-300 border-sky-400/45',
      stroke: '#38bdf8',
    },
    emerald: {
      ring: 'ring-1 ring-emerald-400/50',
      line: 'bg-emerald-400/50',
      orb: isTouching
        ? 'bg-emerald-400 ring-4 ring-emerald-400/25 scale-125'
        : 'bg-white/95 ring-2 ring-emerald-400/85',
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45',
      stroke: '#34d399',
    },
    amber: {
      ring: 'ring-1 ring-amber-400/50',
      line: 'bg-amber-400/50',
      orb: isTouching
        ? 'bg-amber-400 ring-4 ring-amber-400/25 scale-125'
        : 'bg-white/95 ring-2 ring-amber-400/85',
      badge: 'bg-amber-500/20 text-amber-300 border-amber-400/45',
      stroke: '#fbbf24',
    },
  }[meta.tone];

  // Lightweight pure-SVG path geometry for Effects-section visualization (zero RAF CPU cost)
  const filterCurvePaths = useMemo(() => {
    if (target !== 'ifxFilter' && target !== 'masterFx') return null;
    const isHp = target === 'ifxFilter' && masterFilterType === 'highpass';
    const cutX = 6 + xNorm * 188;
    const resAmp = yNorm * 34;
    const points: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const px = (i / 40) * 200;
      const dist = (px - cutX) / 22;
      const baseLevel = isHp
        ? px < cutX
          ? Math.max(8, 52 - Math.abs(dist) * 28)
          : 52
        : px > cutX
          ? Math.max(8, 52 - Math.abs(dist) * 28)
          : 52;
      const peak = Math.exp(-dist * dist * 1.9) * resAmp;
      const py = Math.max(6, Math.min(94, 100 - (baseLevel + peak)));
      points.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    const linePath = points.join(' ');
    const areaPath = `${linePath} L 200 100 L 0 100 Z`;
    return { linePath, areaPath };
  }, [target, masterFilterType, xNorm, yNorm]);

  const chorusWavePaths = useMemo(() => {
    if (target !== 'ifxChorus') return null;
    const cycles = 1.4 + xNorm * 4.2;
    const amp = 4 + yNorm * 28;
    const buildWave = (phaseOffset: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= 44; i++) {
        const px = (i / 44) * 200;
        const py = 50 + Math.sin((i / 44) * Math.PI * 2 * cycles + phaseOffset) * amp;
        pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    return { w1: buildWave(0), w2: buildWave(1.65) };
  }, [target, xNorm, yNorm]);

  const cursorX = xNorm * 200;
  const cursorY = (1 - yNorm) * 100;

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
          isIfxMode || isLoopMod ? toneClasses.ring : ''
        }`}
      >
        {/* Minimal dot matrix grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage: 'radial-gradient(rgba(186,218,255,0.42) 1px, transparent 1px)',
            backgroundSize: '12px 12px',
          }}
        />

        {/* Reactive Effect Visualization Overlay */}
        <svg
          viewBox="0 0 200 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {(target === 'ifxDelay' || target === 'loopDelay') &&
            Array.from({ length: 5 }, (_, idx) => {
              const stepIdx = idx + 1;
              const spacing = 10 + xNorm * 26;
              const ex = (cursorX + stepIdx * spacing) % 200;
              const ey = Math.min(92, cursorY + stepIdx * (2 + (1 - yNorm) * 4));
              const alpha = Math.max(0.12, (0.28 + yNorm * 0.65) * Math.pow(0.72, idx));
              const r = Math.max(1.8, 5.2 - idx * 0.7);
              return (
                <circle
                  key={idx}
                  cx={ex}
                  cy={ey}
                  r={r}
                  fill={idx % 2 === 0 ? '#fbbf24' : '#38bdf8'}
                  opacity={alpha}
                />
              );
            })}

          {target === 'ifxReverb' &&
            [1, 2, 3].map((ring) => {
              const rx = 14 + ring * (10 + yNorm * 20);
              const ry = 8 + ring * (6 + yNorm * 13);
              const alpha = Math.max(0.1, (0.2 + xNorm * 0.7) * (1 - ring * 0.22));
              return (
                <ellipse
                  key={ring}
                  cx={cursorX}
                  cy={cursorY}
                  rx={rx}
                  ry={ry}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.2"
                  opacity={alpha}
                />
              );
            })}

          {filterCurvePaths && (
            <>
              <path d={filterCurvePaths.areaPath} fill={toneClasses.stroke} opacity="0.14" />
              <path
                d={filterCurvePaths.linePath}
                fill="none"
                stroke={toneClasses.stroke}
                strokeWidth="1.6"
                opacity="0.78"
              />
            </>
          )}

          {chorusWavePaths && (
            <>
              <path
                d={chorusWavePaths.w1}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.5"
                opacity={0.3 + yNorm * 0.65}
              />
              <path
                d={chorusWavePaths.w2}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.3"
                opacity={0.25 + yNorm * 0.6}
              />
            </>
          )}
        </svg>

        {/* Subtle center calibration cross */}
        <div className="absolute inset-y-0 left-1/2 w-px bg-sky-200/[0.06] pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-sky-200/[0.06] pointer-events-none" />

        {(isTouching || hold || isIfxMode || isLoopMod) && (
          <>
            <div
              className={`absolute top-0 bottom-0 w-px pointer-events-none ${toneClasses.line}`}
              style={{ left: `${xNorm * 100}%` }}
            />
            <div
              className={`absolute left-0 right-0 h-px pointer-events-none ${toneClasses.line}`}
              style={{ top: `${(1 - yNorm) * 100}%` }}
            />
            <div
              className={`absolute w-3 h-3 -ml-[6px] -mt-[6px] rounded-full pointer-events-none transition-transform duration-75 ${toneClasses.orb}`}
              style={{ left: `${xNorm * 100}%`, top: `${(1 - yNorm) * 100}%` }}
            />
          </>
        )}

        {/* Clear Active Effect Badge & Axis Description */}
        <div className="absolute top-1 left-1 right-1 flex items-center justify-between gap-1 text-[7.5px] lg:text-[8.5px] font-mono-tech pointer-events-none">
          <span
            className={`px-1.5 py-[1px] rounded border font-semibold uppercase tracking-wide truncate ${toneClasses.badge}`}
          >
            {meta.badge}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-zinc-300/85 lowercase">{meta.axes}</span>
            {gateArp && <span className="text-[#ff5500] font-semibold">arp</span>}
          </div>
        </div>

        <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[8px] font-mono-tech text-zinc-400 pointer-events-none">
          <span>x:{Math.round(xNorm * 100)}</span>
          <span>y:{Math.round(yNorm * 100)}</span>
        </div>
      </div>
    </div>
  );
};
