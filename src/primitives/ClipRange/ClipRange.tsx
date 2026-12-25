'use client';
import type { PrimitivePartProps } from '../parts.js';
import { customizePart } from '../customization.js';
/* ClipRange. Start + length pair of native range inputs for trimming media. Host owns both values; the length
   ceiling follows the picked start so the clip never runs past max. */
import { useId, type ReactNode } from 'react';

export interface ClipRangeProps {
  className?: string;
  slotProps?: { root?: PrimitivePartProps; start?: PrimitivePartProps; length?: PrimitivePartProps; value?: PrimitivePartProps };

  /** Accessible name for the pair (e.g. "Clip range"). Required. */
  label: string;
  /** Label for the start input (e.g. "Start"). Required. */
  startLabel: string;
  /** Label for the length input (e.g. "Length"). Required. */
  lengthLabel: string;
  /** Range floor in seconds. */
  min?: number;
  /** Media duration in seconds. Required. */
  max: number;
  /** Step in seconds. Defaults to 0.1. */
  step?: number;
  /** Unit shown after values (e.g. "s"). */
  unit?: string;
  /** Clip start in seconds. Host owns the value. Required. */
  start: number;
  /** Clip length in seconds. Host owns the value. Required. */
  length: number;
  /** Called with the clamped start. */
  onStartChange?: (start: number) => void;
  /** Called with the clamped length. */
  onLengthChange?: (length: number) => void;
  /** Disables both sliders. */
  disabled?: boolean;
  /** Formats seconds for the readout. Defaults to m:ss.t. */
  formatValue?: (seconds: number) => string;
  /** Extra help or budget note under the pair. */
  children?: ReactNode;
}

/** Formats seconds as m:ss.t for clip readouts. */
export function formatClipTime(seconds: number): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
  const t = Math.floor((clamped % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

const clean = (value: number) => (Number.isFinite(value) ? Number(value.toPrecision(12)) : value);

/* Snaps to the step grid anchored at base, staying inside [lo, hi]. */
function snapToStep(value: number, base: number, step: number, lo: number, hi: number): number {
  const snapped = clean(base + Math.round((value - base) / step + 1e-9) * step);
  if (snapped > hi) {
    const down = clean(base + Math.floor((hi - base) / step + 1e-9) * step);
    return Math.min(hi, Math.max(lo, down));
  }
  return Math.min(hi, Math.max(lo, snapped));
}

export function ClipRange({ className, slotProps, label, startLabel, lengthLabel, min = 0, max, step = 0.1, unit, start, length, disabled, onStartChange, onLengthChange, formatValue = formatClipTime, children }: ClipRangeProps) {
  const uid = useId();
  const startId = `${uid}-start`;
  const lengthId = `${uid}-length`;
  const valueId = `${uid}-value`;
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) ? Math.max(safeMin, max) : safeMin;
  const safeStep = Number.isFinite(step) && step > 0 ? step : 0.1;
  const safeStart = Number.isFinite(start) ? start : safeMin;
  const safeLength = Number.isFinite(length) ? Math.max(0, length) : 0;
  const clampedStart = snapToStep(safeStart, safeMin, safeStep, safeMin, safeMax);
  const lengthCeiling = clean(Math.max(0, safeMax - clampedStart));
  /* Zero-length clips are allowed only at the endpoint (start === max); otherwise the minimum is one step or the remaining ceiling. */
  const lengthFloor = clean(Math.min(safeStep, lengthCeiling));
  const lengthMax = clean(lengthFloor + Math.floor((lengthCeiling - lengthFloor) / safeStep + 1e-9) * safeStep);
  const clampedLength = snapToStep(safeLength, lengthFloor, safeStep, lengthFloor, lengthMax);
  const end = clean(clampedStart + clampedLength);
  return (
    <div role="group" aria-label={label} className="cieo cieo-clip-range" {...customizePart(slotProps?.root, "cieo cieo-clip-range", undefined, className)}>
      <div className="cieo-clip-range-row" {...customizePart(slotProps?.start, "cieo-clip-range-row", undefined)}>
        <label htmlFor={startId}>{startLabel}</label>
        <input id={startId} type="range" min={safeMin} max={safeMax} step={safeStep} value={clampedStart} disabled={disabled} onChange={(e) => { const next = Number(e.target.value); if (Number.isFinite(next)) onStartChange?.(snapToStep(next, safeMin, safeStep, safeMin, safeMax)); }} />
      </div>
      <div className="cieo-clip-range-row" {...customizePart(slotProps?.length, "cieo-clip-range-row", undefined)}>
        <label htmlFor={lengthId}>{lengthLabel}</label>
        <input id={lengthId} type="range" min={lengthFloor} max={lengthMax} step={safeStep} value={clampedLength} disabled={disabled} onChange={(e) => { const next = Number(e.target.value); if (Number.isFinite(next)) onLengthChange?.(snapToStep(next, lengthFloor, safeStep, lengthFloor, lengthMax)); }} />
      </div>
      <output htmlFor={`${startId} ${lengthId}`} id={valueId} className="cieo-clip-range-value" {...customizePart(slotProps?.value, "cieo-clip-range-value", undefined)}>
        {formatValue(clampedStart)} – {formatValue(end)}{unit ? ` ${unit}` : ''}
      </output>
      {children}
    </div>
  );
}
