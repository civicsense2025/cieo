'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/* Toast. Transient status notice with auto-dismiss, hover/focus pause, controllable open state, and spring exit presence. */
import { useEffect, useRef } from 'react';
import { useDismiss, usePresence } from '../../react/index.js';
import { useControllableState } from '../../state/react.js';
import { motionAttrs } from '../motion.js';
import { customizePart } from '../customization.js';
const MAX_TOAST_DURATION = 2147483647;
/** Starts (or restarts) the deadline for a duration at now. Non-positive and non-finite durations never fire; longer durations are capped at the maximum timer delay. */
export function startToastDeadline(duration, now) {
    if (!Number.isFinite(duration) || duration <= 0)
        return { remaining: 0, firesAt: null };
    const safeDuration = Math.min(duration, MAX_TOAST_DURATION);
    const base = Number.isFinite(now) ? now : 0;
    return { remaining: safeDuration, firesAt: base + safeDuration };
}
/** Freezes a running deadline at now; the returned remaining resumes it later. Idles pass through. */
export function pauseToastDeadline(state, now) {
    if (state.firesAt === null)
        return state;
    const base = Number.isFinite(now) ? now : 0;
    return { remaining: Math.max(0, state.firesAt - base), firesAt: null };
}
/** ms to arm when resuming a paused deadline; 0 means no timer. */
export function resumeToastDelay(state) {
    return state.firesAt === null && Number.isFinite(state.remaining) && state.remaining > 0 ? state.remaining : 0;
}
const ORIGINS = {
    fade: { x: 0, y: 0, scale: 1, opacity: 0, blur: 0 },
    rise: { x: 0, y: 4, scale: 1, opacity: 0, blur: 0 },
    scale: { x: 0, y: 0, scale: 0.96, opacity: 0, blur: 0 },
};
export function Toast({ className, slotProps, message, tone = 'info', open: openProp, defaultOpen = true, onOpenChange, onDone, duration = 5000, dismissLabel = 'Dismiss', children, motion, entering = 'rise', exiting = 'rise', }) {
    const [open, setOpen] = useControllableState({
        value: openProp,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });
    const enterOrigin = entering === 'none' ? { x: 0, y: 0, scale: 1, opacity: 1, blur: 0 } : entering === 'fade' ? ORIGINS.fade : entering === 'scale' ? ORIGINS.scale : ORIGINS.rise;
    const exitOrigin = exiting === 'none' ? { x: 0, y: 0, scale: 1, opacity: 1, blur: 0 } : exiting === 'fade' ? ORIGINS.fade : exiting === 'scale' ? ORIGINS.scale : ORIGINS.rise;
    const origin = open ? enterOrigin : exitOrigin;
    const { mounted, ref } = usePresence(open, { disabled: motion === false, from: origin });
    const done = useRef(() => { });
    done.current = () => {
        setOpen(false);
        onDone?.();
    };
    useDismiss(open, () => done.current(), [ref], { outside: false });
    const timer = useRef(null);
    const deadline = useRef(startToastDeadline(duration, Date.now()));
    function clearTimer() {
        if (timer.current !== null) {
            clearTimeout(timer.current);
            timer.current = null;
        }
    }
    function arm(ms) {
        clearTimer();
        if (!Number.isFinite(ms) || ms <= 0 || !open) {
            deadline.current = { remaining: 0, firesAt: null };
            return;
        }
        const delay = Math.min(ms, MAX_TOAST_DURATION);
        deadline.current = startToastDeadline(delay, Date.now());
        timer.current = setTimeout(() => {
            timer.current = null;
            deadline.current = { remaining: 0, firesAt: null };
            done.current();
        }, delay);
    }
    useEffect(() => {
        arm(duration);
        return clearTimer;
    }, [open, duration, message]);
    function pause() {
        deadline.current = pauseToastDeadline(deadline.current, Date.now());
        clearTimer();
    }
    function resume() {
        if (timer.current === null)
            arm(resumeToastDelay(deadline.current));
    }
    if (!mounted)
        return null;
    return (_jsxs("div", { ref: ref, role: tone === 'danger' || tone === 'warning' ? 'alert' : 'status', "data-tone": tone, className: "cieo cieo-toast", onPointerEnter: pause, onPointerLeave: resume, onFocus: pause, onBlur: (e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
                resume();
        }, ...motionAttrs({ motion }), ...customizePart(slotProps?.root, 'cieo cieo-toast', undefined, className), children: [_jsx("p", { className: "cieo-toast-message", ...customizePart(slotProps?.message, 'cieo-toast-message', undefined), children: message }), children ? (_jsx("div", { className: "cieo-toast-action", ...customizePart(slotProps?.action, 'cieo-toast-action', undefined), children: children })) : null, _jsx("button", { type: "button", "aria-label": dismissLabel, className: "cieo-toast-dismiss", onClick: () => done.current(), ...customizePart(slotProps?.dismiss, 'cieo-toast-dismiss', undefined), children: "\u00D7" })] }));
}
