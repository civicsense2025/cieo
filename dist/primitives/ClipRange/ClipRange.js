'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { customizePart } from '../customization.js';
/* ClipRange. Start + length pair of native range inputs for trimming media. Host owns both values; the length
   ceiling follows the picked start so the clip never runs past max. */
import { useId } from 'react';
/** Formats seconds as m:ss.t for clip readouts. */
export function formatClipTime(seconds) {
    const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
    const m = Math.floor(clamped / 60);
    const s = Math.floor(clamped % 60);
    const t = Math.floor((clamped % 1) * 10);
    return `${m}:${String(s).padStart(2, '0')}.${t}`;
}
export function ClipRange({ className, slotProps, label, startLabel, lengthLabel, min = 0, max, step = 0.1, unit, start, length, disabled, onStartChange, onLengthChange, formatValue = formatClipTime, children }) {
    const uid = useId();
    const startId = `${uid}-start`;
    const lengthId = `${uid}-length`;
    const valueId = `${uid}-value`;
    const safeMin = Number.isFinite(min) ? min : 0;
    const safeMax = Number.isFinite(max) ? Math.max(safeMin, max) : safeMin;
    const safeStep = Number.isFinite(step) && step > 0 ? step : 0.1;
    const safeStart = Number.isFinite(start) ? start : safeMin;
    const safeLength = Number.isFinite(length) ? Math.max(0, length) : 0;
    const clampedStart = Math.min(safeMax, Math.max(safeMin, safeStart));
    const lengthCeiling = Math.max(0, safeMax - clampedStart);
    const lengthFloor = Math.min(safeStep, lengthCeiling);
    const clampedLength = Math.min(safeLength, lengthCeiling);
    const end = clampedStart + clampedLength;
    return (_jsxs("div", { role: "group", "aria-label": label, className: "cieo cieo-clip-range", ...customizePart(slotProps?.root, "cieo cieo-clip-range", undefined, className), children: [_jsxs("div", { className: "cieo-clip-range-row", ...customizePart(slotProps?.start, "cieo-clip-range-row", undefined), children: [_jsx("label", { htmlFor: startId, children: startLabel }), _jsx("input", { id: startId, type: "range", min: safeMin, max: safeMax, step: safeStep, value: clampedStart, disabled: disabled, onChange: (e) => onStartChange?.(Math.min(safeMax, Math.max(safeMin, Number(e.target.value)))) })] }), _jsxs("div", { className: "cieo-clip-range-row", ...customizePart(slotProps?.length, "cieo-clip-range-row", undefined), children: [_jsx("label", { htmlFor: lengthId, children: lengthLabel }), _jsx("input", { id: lengthId, type: "range", min: lengthFloor, max: lengthCeiling, step: safeStep, value: clampedLength, disabled: disabled, onChange: (e) => onLengthChange?.(Math.min(lengthCeiling, Math.max(lengthFloor, Number(e.target.value)))) })] }), _jsxs("output", { htmlFor: `${startId} ${lengthId}`, id: valueId, className: "cieo-clip-range-value", ...customizePart(slotProps?.value, "cieo-clip-range-value", undefined), children: [formatValue(clampedStart), " \u2013 ", formatValue(end), unit ? ` ${unit}` : ''] }), children] }));
}
