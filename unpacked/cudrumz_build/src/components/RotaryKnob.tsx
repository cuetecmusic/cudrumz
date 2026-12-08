import React, { useCallback, useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  logarithmic?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  color?: 'orange' | 'blue' | 'mint' | 'white';
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
}

const COLOR_HEX: Record<NonNullable<RotaryKnobProps['color']>, string> = {
  orange: '#ff5500',
  blue: '#3b82f6',
  mint: '#10b981',
  white: '#e4e4e7',
};

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  logarithmic = false,
  size = 'md',
  color = 'orange',
  formatValue,
  onChange,
}) => {
  const dragState = useRef<{ startY: number; startNorm: number } | null>(null);

  const toNorm = useCallback(
    (v: number) => {
      const clamped = Math.max(min, Math.min(max, v));
      if (logarithmic && min > 0) {
        return Math.log(clamped / min) / Math.log(max / min);
      }
      return (clamped - min) / (max - min);
    },
    [min, max, logarithmic]
  );

  const fromNorm = useCallback(
    (n: number) => {
      const clamped = Math.max(0, Math.min(1, n));
      if (logarithmic && min > 0) {
        return min * Math.pow(max / min, clamped);
      }
      return min + clamped * (max - min);
    },
    [min, max, logarithmic]
  );

  const norm = toNorm(value);
  const angle = -135 + norm * 270;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { startY: e.clientY, startNorm: norm };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const deltaY = dragState.current.startY - e.clientY;
    const sensitivity = e.shiftKey ? 360 : 140;
    const nextNorm = Math.max(0, Math.min(1, dragState.current.startNorm + deltaY / sensitivity));
    onChange(fromNorm(nextNorm));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current) {
      dragState.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleDoubleClick = () => {
    if (defaultValue !== undefined) onChange(defaultValue);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.04 : -0.04;
    onChange(fromNorm(Math.max(0, Math.min(1, norm + delta))));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(fromNorm(Math.min(1, norm + 0.04)));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(fromNorm(Math.max(0, norm - 0.04)));
    }
  };

  const dim = size === 'lg' ? 48 : size === 'md' ? 40 : size === 'sm' ? 34 : 30;
  const displayStr = formatValue ? formatValue(value) : `${Math.round(norm * 100)}`;
  const accent = COLOR_HEX[color];

  const cx = 32;
  const cy = 32;
  const rArc = 27;

  const polar = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + rArc * Math.cos(rad), y: cy + rArc * Math.sin(rad) };
  };

  const arc = (startDeg: number, endDeg: number) => {
    if (Math.abs(endDeg - startDeg) < 0.8) return '';
    const s = polar(startDeg);
    const e = polar(endDeg);
    const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${rArc} ${rArc} 0 ${large} 1 ${e.x} ${e.y}`;
  };

  const trackArc = arc(-135, 135);
  const activeArc = arc(-135, angle);

  return (
    <div
      className="flex flex-col items-center select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number(value.toFixed(2))}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        title={`${label}: ${displayStr}`}
        className="relative cursor-ns-resize rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        style={{ width: dim, height: dim, touchAction: 'none' }}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          {/* Thin precision arc track */}
          <path
            d={trackArc}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {activeArc && (
            <path
              d={activeArc}
              fill="none"
              stroke={accent}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}
          {/* Flat TE anodized encoder body */}
          <circle
            cx="32"
            cy="32"
            r="20.5"
            fill="#282b33"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
          />
          <circle cx="32" cy="32" r="15.5" fill="#1e2026" />
          {/* Sharp radial notch */}
          <g transform={`rotate(${angle} 32 32)`}>
            <line
              x1="32"
              y1="26"
              x2="32"
              y2="13.5"
              stroke={accent}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>
      <span className="mt-0.5 text-[9.5px] font-medium lowercase tracking-tight text-zinc-300 whitespace-nowrap leading-tight">
        {label}
      </span>
      <span className="text-[8.5px] font-mono-tech text-zinc-400 leading-none">
        {displayStr}
      </span>
    </div>
  );
};
