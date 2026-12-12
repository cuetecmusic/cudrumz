import React, { useState } from 'react';
import { LoopFxState, LoopStutterMode, SkinId } from '../audio/types';

interface LoopFxRackProps {
  loopFx: LoopFxState;
  isPlaying: boolean;
  skin: SkinId;
  onChange: (updater: (prev: LoopFxState) => LoopFxState) => void;
  onReset: () => void;
}

type PadId =
  | 'hpFilter'
  | 'stut8'
  | 'stut16'
  | 'roll32'
  | 'lpFilter'
  | 'delay'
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
  // Row 1
  { id: 'hpFilter', label: 'hp filter', sub: 'xy sweep', accent: 'sky', xyLinked: true },
  { id: 'stut8', label: 'stut 1/8', sub: '2-step', accent: 'amber' },
  { id: 'stut16', label: 'stut 1/16', sub: '1-step', accent: 'amber' },
  { id: 'roll32', label: 'roll 1/32', sub: 'drum roll', accent: 'orange' },
  // Row 2 (LP Filter directly under HP Filter; XY Delay in 2nd slot)
  { id: 'lpFilter', label: 'lp filter', sub: 'xy sweep', accent: 'orange', xyLinked: true },
  { id: 'delay', label: 'delay', sub: 'xy echo', accent: 'amber', xyLinked: true },
  { id: 'flanger', label: 'flanger', sub: 'xy sweep', accent: 'sky', xyLinked: true },
  { id: 'reverb', label: 'reverb', sub: 'xy wash', accent: 'emerald', xyLinked: true },
];

function formatFreqShort(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}`;
}

export const LoopFxRack: React.FC<LoopFxRackProps> = ({
  loopFx,
  isPlaying,
  skin,
  onChange,
  onReset,
}) => {
  const [latch, setLatch] = useState(false);
  const isLightSkin = skin === 'cream';

  const isPadActive = (id: PadId): boolean => {
    switch (id) {
      case 'hpFilter':
        return loopFx.hpFilter;
      case 'lpFilter':
        return loopFx.lpFilter;
      case 'stut8':
        return loopFx.stutter === '1/8';
      case 'stut16':
        return loopFx.stutter === '1/16';
      case 'roll32':
        return loopFx.stutter === '1/32';
      case 'delay':
        return loopFx.delay;
      case 'flanger':
        return loopFx.flanger;
      case 'reverb':
        return loopFx.reverb;
    }
  };

  const setPadState = (id: PadId, active: boolean) => {
    onChange((prev) => {
      switch (id) {
        case 'hpFilter':
          return { ...prev, hpFilter: active };
        case 'lpFilter':
          return { ...prev, lpFilter: active };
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
        case 'delay':
          return { ...prev, delay: active };
        case 'flanger':
          return { ...prev, flanger: active };
        case 'reverb':
          return { ...prev, reverb: active };
      }
    });
  };

  const anyActive =
    loopFx.hpFilter ||
    loopFx.lpFilter ||
    loopFx.stutter !== 'none' ||
    loopFx.delay ||
    loopFx.flanger ||
    loopFx.reverb;

  const xyModActive =
    loopFx.hpFilter || loopFx.lpFilter || loopFx.delay || loopFx.flanger || loopFx.reverb;

  const activeTokens: string[] = [];
  if (loopFx.hpFilter) activeTokens.push(`hp ${formatFreqShort(loopFx.hpCutoff)}`);
  if (loopFx.lpFilter) activeTokens.push(`lp ${formatFreqShort(loopFx.lpCutoff)}`);
  if (loopFx.stutter !== 'none') activeTokens.push(loopFx.stutter);
  if (loopFx.delay) activeTokens.push('delay');
  if (loopFx.flanger) activeTokens.push('flanger');
  if (loopFx.reverb) activeTokens.push('reverb');

  const accentClasses = (accent: LoopPadDef['accent'], active: boolean) => {
    if (!active) {
      return 'te-key hover:brightness-105';
    }
    if (accent === 'orange') {
      return 'bg-gradient-to-b from-[#442318] to-[#2b150e] text-white ring-1 ring-[#ff5500] shadow-[inset_0_1px_0_rgba(255,150,100,0.28),0_0_14px_rgba(255,85,0,0.24)]';
    }
    if (accent === 'sky') {
      return 'bg-gradient-to-b from-[#173654] to-[#0e2236] text-sky-100 ring-1 ring-sky-400 shadow-[inset_0_1px_0_rgba(125,211,252,0.28),0_0_14px_rgba(56,189,248,0.24)]';
    }
    if (accent === 'emerald') {
      return 'bg-gradient-to-b from-[#133b34] to-[#0b2420] text-emerald-100 ring-1 ring-emerald-400 shadow-[inset_0_1px_0_rgba(110,231,183,0.28),0_0_14px_rgba(52,211,153,0.22)]';
    }
    return 'bg-gradient-to-b from-[#3b2f15] to-[#241c0b] text-amber-100 ring-1 ring-amber-400 shadow-[inset_0_1px_0_rgba(252,211,77,0.25),0_0_14px_rgba(251,191,36,0.22)]';
  };

  const ledColor = (accent: LoopPadDef['accent'], active: boolean) => {
    if (!active) {
      return isLightSkin
        ? 'bg-slate-400/75 shadow-[inset_0_1px_1px_rgba(0,0,0,0.35)]'
        : 'bg-zinc-600/75 shadow-[inset_0_1px_1px_rgba(0,0,0,0.8)]';
    }
    if (accent === 'orange') return 'bg-[#ff5500] shadow-[0_0_7px_#ff5500]';
    if (accent === 'sky') return 'bg-sky-400 shadow-[0_0_7px_#38bdf8]';
    if (accent === 'emerald') return 'bg-emerald-400 shadow-[0_0_7px_#34d399]';
    return 'bg-amber-400 shadow-[0_0_7px_#fbbf24]';
  };

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="te-rack rounded-xl px-2 py-1 lg:px-2.5 lg:py-1.5 flex flex-col justify-between gap-1 lg:gap-1.5 flex-1 min-h-[62px] overflow-hidden select-none"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-1.5 shrink-0 leading-none">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              anyActive
                ? xyModActive
                  ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                  : 'bg-[#ff5500] shadow-[0_0_8px_#ff5500]'
                : isPlaying
                  ? 'bg-emerald-500'
                  : isLightSkin
                    ? 'bg-slate-400'
                    : 'bg-sky-300/25'
            }`}
          />
          <span className="text-[7.5px] lg:text-[9.5px] font-mono-tech lowercase tracking-wider cu-text-primary whitespace-nowrap">
            loop fx
          </span>
          <span className="text-[7.5px] lg:text-[9px] font-mono-tech cu-text-subtle whitespace-nowrap">
            ·
          </span>
          <span
            className={`text-[7.5px] lg:text-[9px] font-mono-tech truncate ${
              xyModActive
                ? isLightSkin
                  ? 'text-sky-700 font-semibold'
                  : 'text-sky-300'
                : anyActive
                  ? isLightSkin
                    ? 'text-[#d94800] font-semibold'
                    : 'text-[#ff7a33]'
                  : 'cu-text-subtle'
            }`}
          >
            {anyActive
              ? xyModActive
                ? `${activeTokens.join(' · ')} (xy)`
                : activeTokens.join(' · ')
              : latch
                ? 'latch'
                : 'punch-in'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setLatch((v) => !v)}
            className={`te-key px-1.5 lg:px-2 py-0.5 rounded text-[7px] lg:text-[8.5px] font-mono-tech whitespace-nowrap transition-colors ${
              latch
                ? isLightSkin
                  ? 'text-sky-700 font-semibold ring-1 ring-sky-600'
                  : 'text-sky-300 ring-1 ring-sky-400'
                : 'cu-text-subtle'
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
                ? isLightSkin
                  ? 'text-[#d94800] font-semibold ring-1 ring-[#ff5500]/75'
                  : 'text-[#ff7a33] ring-1 ring-[#ff5500]/65 hover:text-white'
                : 'cu-text-subtle opacity-50'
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
          const padSub =
            pad.id === 'hpFilter'
              ? `${formatFreqShort(loopFx.hpCutoff)}Hz · xy`
              : pad.id === 'lpFilter'
                ? `${formatFreqShort(loopFx.lpCutoff)}Hz · xy`
                : pad.sub;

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
              className={`h-full min-h-[22px] rounded-lg px-2 py-1 flex flex-col items-start justify-center overflow-hidden transition-[filter,box-shadow,background] duration-100 ${accentClasses(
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
                <span
                  className={`text-[6.5px] lg:text-[8px] font-mono-tech lowercase whitespace-nowrap truncate leading-none ${
                    active ? 'text-white/80' : 'cu-text-subtle'
                  }`}
                >
                  {padSub}
                </span>
                {pad.xyLinked && (
                  <span
                    className={`text-[6px] lg:text-[7px] font-mono-tech lowercase leading-none shrink-0 ${
                      active
                        ? 'text-white/95'
                        : isLightSkin
                          ? 'text-sky-700 font-semibold'
                          : 'text-sky-300/60'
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
