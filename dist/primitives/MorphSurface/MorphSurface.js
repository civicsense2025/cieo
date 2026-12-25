'use client';
import { jsx as _jsx } from "react/jsx-runtime";
/* MorphSurface: interruptible FLIP Container Transform driven by 5-channel SpringRect (x, y, width, height, radius). */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { S, allowed, config, now, run } from '../../core/spring.js';
import { SpringRect } from '../../live/index.js';
import { customizePart } from '../customization.js';
import { styleLease } from '../style-lease.js';
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const cfgOf = (p) => (typeof p === 'string' ? (Object.hasOwn(S, p) ? S[p] : S.base) : p);
/* Shared cross-mount snapshot cache keyed by layoutId (bounded LRU <= 256) so unmounting source -> mounting target morphs seamlessly. */
const geometryRegistry = new Map();
function rememberGeometry(id, rect) {
    geometryRegistry.delete(id);
    geometryRegistry.set(id, rect);
    if (geometryRegistry.size > 256) {
        const oldest = geometryRegistry.keys().next().value;
        if (oldest !== undefined)
            geometryRegistry.delete(oldest);
    }
}
function readGeometry(el) {
    const r = el.getBoundingClientRect();
    let radius = 0;
    if (typeof getComputedStyle === 'function') {
        const parsed = parseFloat(getComputedStyle(el).borderTopLeftRadius);
        if (Number.isFinite(parsed))
            radius = parsed;
    }
    return { x: r.left, y: r.top, width: r.width, height: r.height, radius };
}
export function MorphSurface({ className, slotProps, layoutId, stateKey, anchorRect, preset = 'base', motion = true, disabled = false, children, }) {
    const isDisabled = disabled || motion === false;
    const ref = useRef(null);
    const springRef = useRef(null);
    const cancelRef = useRef(null);
    const leaseRef = useRef(null);
    const unmountingRef = useRef(false);
    useIso(() => () => { unmountingRef.current = true; }, []);
    useIso(() => {
        const el = ref.current;
        if (!el)
            return;
        const lease = styleLease(el);
        leaseRef.current = lease;
        const restoreLease = () => {
            lease.restoreAll();
            if (leaseRef.current === lease)
                leaseRef.current = null;
        };
        const cleanup = () => {
            if (ref.current && unmountingRef.current)
                rememberGeometry(layoutId, readGeometry(ref.current));
            cancelRef.current?.();
            cancelRef.current = null;
            restoreLease();
        };
        cancelRef.current?.();
        cancelRef.current = null;
        lease.write('transform', '');
        lease.write('transform-origin', '');
        const next = readGeometry(el);
        const prev = anchorRect ?? geometryRegistry.get(layoutId);
        rememberGeometry(layoutId, next);
        if (!prev || isDisabled || !allowed('feedback', el) || next.width <= 0 || next.height <= 0) {
            springRef.current = null;
            restoreLease();
            return cleanup;
        }
        const dx = prev.x - next.x;
        const dy = prev.y - next.y;
        const dw = Math.abs(prev.width - next.width);
        const dh = Math.abs(prev.height - next.height);
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && dw < 0.5 && dh < 0.5) {
            restoreLease();
            return cleanup;
        }
        const t0 = now();
        const cfg = config('feedback', cfgOf(preset));
        const z = Math.max(0.7, Math.min(1, cfg.z ?? 1));
        let spring = springRef.current;
        if (spring) {
            spring.retarget(next, t0, cfg.w, z);
        }
        else {
            spring = new SpringRect(prev, t0, { w: cfg.w, zeta: z });
            spring.retarget(next, t0, cfg.w, z);
            springRef.current = spring;
        }
        const applySample = (t) => {
            const s = spring.sample(t);
            const sx = next.width > 0 ? Math.max(0.01, s.width / next.width) : 1;
            const sy = next.height > 0 ? Math.max(0.01, s.height / next.height) : 1;
            const tx = s.x - next.x;
            const ty = s.y - next.y;
            lease.write('transform-origin', '0 0');
            lease.write('transform', `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`);
            if (s.radius > 0) {
                lease.write('border-radius', `${(s.radius / sx).toFixed(2)}px / ${(s.radius / sy).toFixed(2)}px`);
            }
            return s.moving;
        };
        applySample(t0);
        cancelRef.current = run({
            kind: 'feedback',
            step: applySample,
            finish: () => {
                cancelRef.current = null;
                springRef.current = null;
                restoreLease();
            },
        });
        return cleanup;
    }, [layoutId, stateKey, isDisabled]);
    return (_jsx("div", { ref: ref, "data-morph-id": layoutId, "data-motion": isDisabled ? 'off' : 'on', className: "cieo cieo-morph-surface", ...customizePart(slotProps?.root, 'cieo cieo-morph-surface', undefined, className), children: children }));
}
