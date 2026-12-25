// src/primitives/CompactCount/CompactCount.tsx
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/* CompactCount. A count shortened for scanning (26.3K) whose digits roll in the direction of change. The exact number stays in the accessible text. */
import { Digits } from '../../react/index.js';
import { customizePart } from '../customization.js';
function numberFormat(locale, options) {
    try {
        return new Intl.NumberFormat(locale, options);
    }
    catch {
        return new Intl.NumberFormat('en', options);
    }
}
/** Short, locale-aware form of a count: 164, 1.2K, 26.3K, 4M. Negative, fractional and non-finite input is clamped to a whole count of at least 0. An invalid locale falls back to en. */
export function formatCompactCount(n, locale = 'en') {
    const whole = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    return numberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(whole);
}
/** Exact form for screen readers and titles: 26,300. An invalid locale falls back to en. */
export function formatExactCount(n, locale = 'en') {
    const whole = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    return numberFormat(locale).format(whole);
}
export function CompactCount({ className, slotProps, value, locale = 'en', unit, hideZero = true, motion = true }) {
    const short = formatCompactCount(value, locale);
    const exact = `${formatExactCount(value, locale)}${unit ? ` ${unit}` : ''}`;
    const empty = hideZero && short === formatCompactCount(0, locale);
    return (_jsxs("span", { className: "cieo cieo-compact-count", "data-empty": empty ? '' : undefined, title: exact, ...customizePart(slotProps?.root, "cieo cieo-compact-count", undefined, className), children: [_jsx("span", { "aria-hidden": "true", children: empty ? null : motion ? _jsx(Digits, { value: short }) : short }), _jsx("span", { className: "cieo-sr-only", children: exact })] }));
}
