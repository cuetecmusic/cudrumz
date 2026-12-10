import React, { useState } from 'react';
import { LoopFxState, LoopSpeedMode, LoopStutterMode } from '../audio/types';

interface LoopFxRackProps {
  loopFx: LoopFxState;
  isPlaying: boolean;
  onChange: (updater: (prev: LoopFxState) => LoopFxState) => void;
  onReset: () => void;
}

type PadId =
  | 'bitcrusher'
  | 'stut8'
  | 'stut16'
  | 'roll32'
  | 'tapeStop'
  | 'half'
  | 'flanger'
  | 'reverb';

interface LoopPadDef {
  id: PadId;
  label: string;
  sub: string;
  accent: 'orange' | 'sky' | 'emerald' | 'amber';
  xyLinked?: boolean;
}

const LOOP_PADS: LoopPadDef[] = [
  { id: 'bitcrusher', label: 'bitcrusher', sub: 'xy crunch', accent: 'orange', xyLinked: true },
  { id: 'stut8', label: 'stut 1/8', sub: '2-step', accent: 'amber' },
  { id: 'stut16', label: 'stut 1/16', sub: '1-step', accent: 'amber' },
  { id: 'roll32', label: 'roll 1/32', sub: 'drum roll', accent: 'orange' },
  { id: 'tapeStop', label: 'tape stop', sub: 'vinyl brake', accent: 'orange' },
  { id: 'half', label: 'half 1/2×', sub: 'slow groove', accent: 'emerald' },
  { id: 'flanger', label: 'flanger', sub: 'xy sweep', accent: 'sky', xyLinked: true },
  { id: 'reverb', label: 'reverb', sub: 'xy wash', accent: 'emerald', xyLinked: true },
];

export const LoopFxRack: React.FC<LoopFxRackProps> = ({
  loopFx,
  isPlaying,
  onChange,
  onReset,
}) => {
  const [latch, setLatch] = useState(false);

  const isPadActive = (id: PadId): boolean => {
    switch (id) {
      case 'bitcrusher':
        return loopFx.bitcrusher;
      case 'stut8':
        return loopFx.stutter === '1/8';
      case 'stut16':
        return loopFx.stutter === '1/16';
      case 'roll32':
        return loopFx.stutter === '1/32';
      case 'tapeStop':
        return loopFx.tapeStop;
      case 'half':
        return loopFx.speed === 'half';
      case 'flanger':
        return loopFx.flanger;
      case 'reverb':
        return loopFx.reverb;
    }
  };

  const setPadState = (id: PadId, active: boolean) => {
    onChange((prev) => {
      switch (id) {
        case 'bitcrusher':
          return { ...prev, bitcrusher: active };
        case 'stut8': {
          const next: LoopStutterMode = active ? '1/8' : prev.stutter === '1/8' ? 'none' : prev.stutter;
          return { ...prev, stutter: next };
        }
        case 'stut16': {
          const next: LoopStutterMode = active ? '1/16' : prev.stutter === '1/16' ? 'none' : prev.stutter;
          return { ...prev, stutter: next };
        }
        case 'roll32': {
          const next: LoopStutterMode = active ? '1/32' : prev.stutter === '1/32' ? 'none' : prev.stutter;
          return { ...prev, stutter: next };
        }
        case 'tapeStop':
          return { ...prev, tapeStop: active };
        case 'half': {
          const next: LoopSpeedMode = active ? 'half' : prev.speed === 'half' ? 'normal' : prev.speed;
          return { ...prev, speed: next };
        }
        case 'flanger':
          return { ...prev, flanger: active };
        case 'reverb':
          return { ...prev, reverb: active };
      }
    });
  };

  const anyActive =
    loopFx.bitcrusher ||
    loopFx.stutter !== 'none' ||
    loopFx.speed !== 'normal' ||
    loopFx.tapeStop ||
    loopFx.flanger ||
    loopFx.reverb;

  const xyModActive = loopFx.bitcrusher || loopFx.flanger || loopFx.reverb;

  const activeTokens: string[] = [];
  if (loopFx.bitcrusher) activeTokens.push('bitcrusher');
  if (loopFx.stutter !== 'none') activeTokens.push(loopFx.stutter);
  if (loopFx.speed === 'half') activeTokens.push('1/2×');
  if (loopFx.tapeStop) activeTokens.push('stop');
  if (loopFx.flanger) activeTokens.push('flanger');
  if (loopFx.reverb) activeTokens.push('reverb');

  const accentClasses = (accent: LoopPadDef['accent'], active: boolean) => {
    if (!active) {
      return 'te-key text-zinc-200 hover:text-white';
    }
    if (accent === 'orange') {
      return 'bg-gradient-to-b from-[#442318] to-[#2b150e] text-white ring-1 ring-[#ff5500] shadow-[inset_0_1px_0_rgba(255,150,100,0.28),0_0_14px_rgba(255,85,0,0.22)]';
    }
    if (accent === 'sky') {
      return 'bg-gradient-to-b from-[#173654] to-[#0e2236] text-sky-100 ring-1 ring-sky-400 shadow-[inset_0_1px_0_rgba(125,211,252,0.28),0_0_14px_rgba(56,189,248,0.22)]';
    }
    if (accent === 'emerald') {
      return 'bg-gradient-to-b from-[#133b34] to-[#0b2420] text-emerald-100 ring-1 ring-emerald-400 shadow-[inset_0_1px_0_rgba(110,231,183,0.28),0_0_14px_rgba(52,211,153,0.2)]';
    }
    return 'bg-gradient-to-b from-[#3b2f15] to-[#241c0b] text-amber-100 ring-1 ring-amber-400 shadow-[inset_0_1px_0_rgba(252,211,77,0.25),0_0_14px_rgba(251,191,36,0.2)]';
  };

  const ledColor = (accent: LoopPadDef['accent'], active: boolean) => {
    if (!active) return 'bg-zinc-600/75 shadow-[inset_0_1px_1px_rgba(0,0,0,0.8)]';
    if (accent === 'orange') return 'bg-[#ff5500] shadow-[0_0_7px_#ff5500]';
    if (accent === 'sky') return 'bg-sky-400 shadow-[0_0_7px_#38bdf8]';
    if (accent === 'emerald') return 'bg-emerald-400 shadow-[0_0_7px_#34d399]';
    return 'bg-amber-400 shadow-[0_0_7px_#fbbf24]';
  };

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="te-oled rounded-xl px-2 py-1 lg:px-3 lg:py-2 flex flex-col justify-between gap-1 lg:gap-1.5 flex-1 min-h-[36px] overflow-hidden select-none"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 shrink-0 leading-none">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              anyActive
                ? xyModActive
                  ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                  : 'bg-[#ff5500] shadow-[0_0_8px_#ff5500]'
                : isPlaying
                  ? 'bg-emerald-400/75'
                  : 'bg-sky-300/25'
            }`}
          />
          <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase tracking-wider text-sky-100/90 whitespace-nowrap">
            loop fx
          </span>
          <span className="text-[7.5px] lg:text-[9px] font-mono-tech text-zinc-500 whitespace-nowrap">
            ·
          </span>
          <span
            className={`text-[7.5px] lg:text-[9px] font-mono-tech truncate ${
              xyModActive
                ? 'text-sky-300'
                : anyActive
                  ? 'text-[#ff7a33]'
                  : 'text-zinc-400'
            }`}
          >
            {anyActive
              ? `${activeTokens.join(' · ')}${xyModActive ? ' (xy pad)' : ''}`
              : latch
                ? 'latch mode'
                : 'hold punch-in'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setLatch((v) => !v)}
            className={`te-key px-1.5 lg:px-2 py-0.5 rounded text-[7px] lg:text-[8.5px] font-mono-tech whitespace-nowrap transition-colors ${
              latch ? 'text-sky-300 ring-1 ring-sky-400' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            latch
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={!anyActive}
            className={`te-key px-1.5 lg:px-2 py-0.5 rounded text-[7px] lg:text-[8.5px] font-mono-tech whitespace-nowrap transition-colors ${
              anyActive
                ? 'text-[#ff7a33] ring-1 ring-[#ff5500]/65 hover:text-white'
                : 'text-zinc-600 opacity-50'
            }`}
          >
            clear
          </button>
        </div>
      </div>

      {/* 2x4 Machined Performance Pads */}
      <div className="grid grid-cols-4 grid-rows-2 gap-1 lg:gap-1.5 flex-1 min-h-0">
        {LOOP_PADS.map((pad) => {
          const active = isPadActive(pad.id);
          return (
            <button
              key={pad.id}
              type="button"
              onClick={() => {
                if (latch) setPadState(pad.id, !active);
              }}
              onPointerDown={(e) => {
                if (latch) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setPadState(pad.id, true);
              }}
              onPointerUp={(e) => {
                if (latch) return;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                setPadState(pad.id, false);
              }}
              onPointerCancel={() => {
                if (!latch) setPadState(pad.id, false);
              }}
              style={{ touchAction: 'none' }}
              className={`rounded-lg px-2 py-0.5 flex flex-col items-start justify-center min-h-0 overflow-hidden transition-[filter,box-shadow,background] duration-100 ${accentClasses(
                pad.accent,
                active
              )}`}
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-[8.5px] lg:text-[10.5px] font-mono-tech font-semibold lowercase whitespace-nowrap truncate leading-tight">
                  {pad.label}
                </span>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ledColor(pad.accent, active)}`} />
              </div>
              <div className="hidden sm:flex items-center justify-between gap-1 w-full mt-0.5">
                <span className="text-[6.5px] lg:text-[8px] font-mono-tech text-zinc-400/85 lowercase whitespace-nowrap truncate leading-none">
                  {pad.sub}
                </span>
                {pad.xyLinked && (
                  <span
                    className={`text-[6px] lg:text-[7px] font-mono-tech lowercase leading-none shrink-0 ${
                      active ? 'text-white/90' : 'text-sky-300/60'
                    }`}
                  >
                    xy
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
