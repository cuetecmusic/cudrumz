import React, { useCallback, useRef } from 'react';
import { isStagePortraitRotated } from '../audio/viewport';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  logarithmic?: boolean;
  size?: 'mini' | 'xxs' | 'xs' | 'sm' | 'md' | 'lg';
  color?: 'orange' | 'blue' | 'mint' | 'white';
  inline?: boolean;
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
}

const COLOR_HEX: Record<NonNullable<RotaryKnobProps['color']>, string> = {
  orange: '#ff5500',
  blue: '#0284c7',
  mint: '#10b981',
  white: 'var(--cu-knob-white)',
};

const BRIGHT_COLOR_HEX: Record<NonNullable<RotaryKnobProps['color']>, string> = {
  orange: '#ff5500',
  blue: '#38bdf8',
  mint: '#34d399',
  white: 'var(--cu-knob-white)',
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
  inline = false,
  formatValue,
  onChange,
}) => {
  const dragState = useRef<{ startX: number; startY: number; startNorm: number } | null>(null);

  const toNorm = useCallback(
    (v: number) => {
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return 0;
      const safeV = Number.isFinite(v) ? v : min;
      const clamped = Math.max(min, Math.min(max, safeV));
      if (logarithmic && min > 0) {
        return Math.log(clamped / min) / Math.log(max / min);
      }
      return (clamped - min) / (max - min);
    },
    [min, max, logarithmic]
  );

  const fromNorm = useCallback(
    (n: number) => {
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return min;
      const safeN = Number.isFinite(n) ? n : 0;
      const clamped = Math.max(0, Math.min(1, safeN));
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
    dragState.current = { startX: e.clientX, startY: e.clientY, startNorm: norm };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const delta = isStagePortraitRotated()
      ? e.clientX - dragState.current.startX
      : dragState.current.startY - e.clientY;
    const sensitivity = e.shiftKey ? 360 : 140;
    const nextNorm = Math.max(0, Math.min(1, dragState.current.startNorm + delta / sensitivity));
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

  const sizeClass = inline
    ? 'cu-knob-inline'
    : size === 'lg'
      ? 'w-11 h-11 lg:w-12 lg:h-12'
      : size === 'md'
        ? 'w-9 h-9 lg:w-11 lg:h-11'
        : size === 'sm'
          ? 'w-8 h-8 lg:w-10 lg:h-10'
          : size === 'xs'
            ? 'w-7 h-7 lg:w-9 lg:h-9'
            : size === 'xxs'
              ? 'cu-knob-xxs'
              : 'cu-knob-mini';

  const displayStr = formatValue ? formatValue(value) : `${Math.round(norm * 100)}`;
  const accent = color === 'blue' || color === 'mint' ? BRIGHT_COLOR_HEX[color] : COLOR_HEX[color];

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
      className={`flex select-none ${
        inline ? 'flex-row items-center gap-1.5' : 'flex-col items-center w-full min-w-0'
      }`}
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
        className={`relative cursor-ns-resize rounded-full shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${sizeClass}`}
        style={{ touchAction: 'none' }}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          <path
            d={trackArc}
            fill="none"
            stroke="var(--cu-knob-track)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {activeArc && (
            <path
              d={activeArc}
              fill="none"
              stroke={accent}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}
          <circle
            cx="32"
            cy="32"
            r="20.5"
            fill="var(--cu-knob-cap)"
            stroke="var(--cu-knob-ring)"
            strokeWidth="1.1"
          />
          <circle cx="32" cy="32" r="15.5" fill="var(--cu-knob-inner)" />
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
      <div
        className={`flex flex-col ${
          inline ? 'items-start leading-tight' : 'items-center text-center leading-none w-full min-w-0'
        }`}
      >
        <span
          className={`font-medium lowercase tracking-tight cu-text-primary whitespace-nowrap leading-none ${
            inline ? 'text-[9px]' : 'mt-px cu-knob-label max-w-full truncate'
          }`}
        >
          {label}
        </span>
        <span className="cu-knob-val font-mono-tech cu-text-muted leading-none mt-px">
          {displayStr}
        </span>
      </div>
    </div>
  );
};
