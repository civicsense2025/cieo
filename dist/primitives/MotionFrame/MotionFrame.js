'use client';
import { jsx as _jsx } from "react/jsx-runtime";
/* MotionFrame: ResizeObserver height spring + directional contentKey swap on critically damped springs. */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { ARRIVE, S, Track, allowed, config, now, run } from '../../core/spring.js';
import { enter } from '../../dom/index.js';
import { useSharedAxis } from '../../react/index.js';
import { customizePart } from '../customization.js';
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const cfgOf = (p) => (typeof p === 'string' ? S[p] : p);
/* Per-animation style lease: writes are owned until the host changes the property, and restore only touches properties the lease still owns. */
function styleLease(el) {
    const s = el.style;
    const props = new Map();
    const read = (p) => ({ value: s.getPropertyValue(p), priority: s.getPropertyPriority(p) });
    const write = (p, value) => {
        let rec = props.get(p);
        const cur = read(p);
        if (!rec) {
            rec = { saved: cur.value, savedPriority: cur.priority, written: cur.value, writtenPriority: cur.priority, owned: true };
            props.set(p, rec);
        }
        else if (rec.owned && (cur.value !== rec.written || cur.priority !== rec.writtenPriority)) {
            rec.owned = false;
        }
        if (!rec.owned)
            return false;
        if (value === '')
            s.removeProperty(p);
        else
            s.setProperty(p, value);
        rec.written = s.getPropertyValue(p);
        rec.writtenPriority = s.getPropertyPriority(p);
        return true;
    };
    const restore = (p) => {
        const rec = props.get(p);
        if (!rec || !rec.owned)
            return;
        const cur = read(p);
        if (cur.value === rec.written && cur.priority === rec.writtenPriority) {
            if (rec.saved === '')
                s.removeProperty(p);
            else
                s.setProperty(p, rec.saved, rec.savedPriority);
        }
        rec.owned = false;
    };
    const restoreAll = () => { for (const p of props.keys())
        restore(p); };
    return { write, restore, restoreAll };
}
export function MotionFrame({ className, slotProps, contentKey = 'default', direction = 0, axis = 'x', distance = 16, preset = 'soft', motion = true, disabled = false, children, }) {
    const isDisabled = disabled || motion === false;
    const frameRef = useRef(null);
    const measureRef = useRef(null);
    const leaseRef = useRef(null);
    const trackRef = useRef(null);
    const cancelRef = useRef(null);
    const readyRef = useRef(false);
    const prevKeyRef = useRef({ set: false, key: contentKey });
    /* An inline preset object changes identity every render; the observer must not restart for that. */
    const presetRef = useRef(preset);
    presetRef.current = preset;
    const { ref: axisRef } = useSharedAxis(contentKey, direction, {
        axis,
        distance,
        preset,
        disabled: isDisabled,
    });
    /* Neutral arrival when direction === 0 and contentKey changes. */
    useIso(() => {
        if (!prevKeyRef.current.set) {
            prevKeyRef.current = { set: true, key: contentKey };
            return;
        }
        if (Object.is(prevKeyRef.current.key, contentKey))
            return;
        prevKeyRef.current.key = contentKey;
        const el = axisRef.current;
        if (!el || isDisabled || direction !== 0)
            return;
        return enter(el, {
            cfg: cfgOf(preset),
            from: { x: 0, y: 0, opacity: ARRIVE, scale: 1, blur: 0 },
        });
    }, [contentKey, direction, isDisabled]);
    /* ResizeObserver height spring writing directly to frameRef without React re-renders. */
    useIso(() => {
        const frame = frameRef.current;
        const inner = measureRef.current;
        if (!frame || !inner)
            return;
        const restoreLease = () => {
            leaseRef.current?.restoreAll();
            leaseRef.current = null;
        };
        const lease = () => (leaseRef.current ?? (leaseRef.current = styleLease(frame)));
        const syncHeight = (target, jump) => {
            if (!Number.isFinite(target) || target < 0)
                return;
            if (!trackRef.current)
                trackRef.current = new Track(target, cfgOf(preset));
            const tr = trackRef.current;
            if (jump || isDisabled || !allowed('feedback', frame)) {
                cancelRef.current?.();
                cancelRef.current = null;
                tr.jump(target);
                restoreLease();
                return;
            }
            if (Math.abs(tr.target - target) < 0.5 && cancelRef.current)
                return;
            const current = tr.at(now());
            if (Math.abs(current - target) < 0.5) {
                tr.jump(target);
                restoreLease();
                return;
            }
            const l = lease();
            l.write('height', `${current.toFixed(2)}px`);
            l.write('overflow', 'clip');
            tr.set(target, config('feedback', cfgOf(presetRef.current)));
            if (!cancelRef.current) {
                cancelRef.current = run({
                    kind: 'feedback',
                    step: (t) => {
                        leaseRef.current?.write('height', `${Math.max(0, tr.at(t)).toFixed(2)}px`);
                        return tr.prune(t) > 0;
                    },
                    finish: () => {
                        cancelRef.current = null;
                        tr.jump(tr.target);
                        restoreLease();
                    },
                });
            }
        };
        syncHeight(inner.offsetHeight, !readyRef.current);
        readyRef.current = true;
        if (typeof ResizeObserver === 'undefined')
            return;
        const observer = new ResizeObserver(() => {
            syncHeight(inner.offsetHeight, false);
        });
        observer.observe(inner);
        return () => {
            observer.disconnect();
            cancelRef.current?.();
            cancelRef.current = null;
            restoreLease();
        };
    }, [isDisabled]);
    return (_jsx("div", { ref: frameRef, "data-direction": direction, "data-content-key": String(contentKey), "data-motion": isDisabled ? 'off' : 'on', className: "cieo cieo-motion-frame", ...customizePart(slotProps?.root, 'cieo cieo-motion-frame', undefined, className), children: _jsx("div", { ref: measureRef, className: "cieo-motion-frame-content", ...customizePart(slotProps?.content, 'cieo-motion-frame-content'), children: _jsx("div", { ref: axisRef, children: children }, String(contentKey)) }) }));
}
