'use client';
/* MorphSurface: interruptible FLIP Container Transform driven by 5-channel SpringRect (x, y, width, height, radius). */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { S, allowed, config, now, run, type Preset, type SpringConfig } from '../../core/spring.js';
import type { Cancel } from '../../dom/index.js';
import { SpringRect, type RectGeometry } from '../../live/index.js';
import type { PrimitivePartProps } from '../parts.js';
import { customizePart } from '../customization.js';

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const cfgOf = (p: Preset | SpringConfig): SpringConfig => (typeof p === 'string' ? S[p] : p);

type OwnedStyle = { saved: string; savedPriority: string; written: string; writtenPriority: string; owned: boolean };
/* Per-animation style lease: writes are owned until the host changes the property, and restore only touches properties the lease still owns. */
function styleLease(el: HTMLElement) {
  const s = el.style;
  const props = new Map<string, OwnedStyle>();
  const read = (p: string) => ({ value: s.getPropertyValue(p), priority: s.getPropertyPriority(p) });
  const write = (p: string, value: string): boolean => {
    let rec = props.get(p);
    const cur = read(p);
    if (!rec) {
      rec = { saved: cur.value, savedPriority: cur.priority, written: cur.value, writtenPriority: cur.priority, owned: true };
      props.set(p, rec);
    } else if (rec.owned && (cur.value !== rec.written || cur.priority !== rec.writtenPriority)) {
      rec.owned = false;
    }
    if (!rec.owned) return false;
    if (value === '') s.removeProperty(p); else s.setProperty(p, value);
    rec.written = s.getPropertyValue(p);
    rec.writtenPriority = s.getPropertyPriority(p);
    return true;
  };
  const restore = (p: string): void => {
    const rec = props.get(p);
    if (!rec || !rec.owned) return;
    const cur = read(p);
    if (cur.value === rec.written && cur.priority === rec.writtenPriority) {
      if (rec.saved === '') s.removeProperty(p); else s.setProperty(p, rec.saved, rec.savedPriority);
    }
    rec.owned = false;
  };
  const restoreAll = (): void => { for (const p of props.keys()) restore(p); };
  return { write, restore, restoreAll };
}

/* Shared cross-mount snapshot cache keyed by layoutId (bounded LRU <= 256) so unmounting source -> mounting target morphs seamlessly. */
const geometryRegistry = new Map<string, RectGeometry>();
function rememberGeometry(id: string, rect: RectGeometry): void {
  geometryRegistry.delete(id);
  geometryRegistry.set(id, rect);
  if (geometryRegistry.size > 256) {
    const oldest = geometryRegistry.keys().next().value;
    if (oldest !== undefined) geometryRegistry.delete(oldest);
  }
}

function readGeometry(el: HTMLElement): RectGeometry {
  const r = el.getBoundingClientRect();
  let radius = 0;
  if (typeof getComputedStyle === 'function') {
    const parsed = parseFloat(getComputedStyle(el).borderTopLeftRadius);
    if (Number.isFinite(parsed)) radius = parsed;
  }
  return { x: r.left, y: r.top, width: r.width, height: r.height, radius };
}

export interface MorphSurfaceProps {
  className?: string;
  slotProps?: { root?: PrimitivePartProps };
  /** Shared Container Transform identifier across morph states or mounts. */
  layoutId: string;
  /** Optional state key; changing it triggers a same-element FLIP measurement and SpringRect retarget. */
  stateKey?: string | number | boolean;
  /** Optional explicit origin rect (e.g. from TransitionEnvelope.anchorRect). */
  anchorRect?: RectGeometry;
  /** Spring preset or config. Defaults to base. */
  preset?: Preset | SpringConfig;
  /** False disables motion and snaps immediately. Defaults to true. */
  motion?: boolean;
  /** Alias to disable motion. Defaults to false. */
  disabled?: boolean;
  children: ReactNode;
}

export function MorphSurface({
  className,
  slotProps,
  layoutId,
  stateKey,
  anchorRect,
  preset = 'base',
  motion = true,
  disabled = false,
  children,
}: MorphSurfaceProps) {
  const isDisabled = disabled || motion === false;
  const ref = useRef<HTMLDivElement>(null);
  const springRef = useRef<SpringRect | null>(null);
  const cancelRef = useRef<Cancel | null>(null);
  const leaseRef = useRef<ReturnType<typeof styleLease> | null>(null);

  useIso(() => {
    const el = ref.current;
    if (!el) return;
    const lease = styleLease(el);
    leaseRef.current = lease;
    const restoreLease = () => {
      lease.restoreAll();
      if (leaseRef.current === lease) leaseRef.current = null;
    };

    cancelRef.current?.();
    cancelRef.current = null;
    lease.write('transform', '');
    lease.write('transformOrigin', '');
    lease.write('borderRadius', '');

    const next = readGeometry(el);
    const prev = anchorRect ?? geometryRegistry.get(layoutId);
    rememberGeometry(layoutId, next);

    if (!prev || isDisabled || !allowed('feedback', el) || next.width <= 0 || next.height <= 0) {
      springRef.current = null;
      restoreLease();
      return () => {
        if (ref.current) rememberGeometry(layoutId, readGeometry(ref.current));
      };
    }

    const dx = prev.x - next.x;
    const dy = prev.y - next.y;
    const dw = Math.abs(prev.width - next.width);
    const dh = Math.abs(prev.height - next.height);
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && dw < 0.5 && dh < 0.5) {
      restoreLease();
      return () => {
        if (ref.current) rememberGeometry(layoutId, readGeometry(ref.current));
      };
    }

    const t0 = now();
    const cfg = config('feedback', cfgOf(preset));
    const z = Math.max(0.7, Math.min(1, cfg.z ?? 1));
    let spring = springRef.current;
    if (spring) {
      spring.retarget(next, t0, cfg.w, z);
    } else {
      spring = new SpringRect(prev, t0, { w: cfg.w, zeta: z });
      spring.retarget(next, t0, cfg.w, z);
      springRef.current = spring;
    }

    const applySample = (t: number) => {
      const s = spring!.sample(t);
      const sx = next.width > 0 ? Math.max(0.01, s.width / next.width) : 1;
      const sy = next.height > 0 ? Math.max(0.01, s.height / next.height) : 1;
      const tx = s.x - next.x;
      const ty = s.y - next.y;
      lease.write('transformOrigin', '0 0');
      lease.write('transform', `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`);
      if (s.radius > 0) {
        lease.write('borderRadius', `${(s.radius / sx).toFixed(2)}px / ${(s.radius / sy).toFixed(2)}px`);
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

    return () => {
      if (ref.current) rememberGeometry(layoutId, readGeometry(ref.current));
      cancelRef.current?.();
      cancelRef.current = null;
      restoreLease();
    };
  }, [layoutId, stateKey, isDisabled]);

  return (
    <div
      ref={ref}
      data-morph-id={layoutId}
      data-motion={isDisabled ? 'off' : 'on'}
      className="cieo cieo-morph-surface"
      {...customizePart(slotProps?.root, 'cieo cieo-morph-surface', undefined, className)}
    >
      {children}
    </div>
  );
}
