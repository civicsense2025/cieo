/* Headless sheet detents machine: sorted detents, drag, velocity-projected release, snap, and dismiss. */
import { projectToDetent } from '../live/physics.js';
import { createMachineStore, unchanged, type MachineStore, type TransitionEnvelope, type Vector2 } from './types.js';

export interface SheetDetentsState {
  readonly detents: readonly number[];
  readonly index: number;
  readonly position: number;
  readonly dragging: boolean;
}

export type SheetDetentsEvent =
  | { readonly type: 'DRAG'; readonly position: number }
  | { readonly type: 'RELEASE'; readonly position?: number; readonly velocity?: Vector2 }
  | { readonly type: 'SNAP_TO'; readonly index?: number; readonly detent?: number }
  | { readonly type: 'DISMISS'; readonly velocity?: Vector2 };

export interface SheetDetentsOptions {
  readonly detents?: readonly number[];
  readonly initialDetent?: number;
  readonly initialIndex?: number;
  readonly velocityThreshold?: number;
}

function normalizeDetents(raw: readonly number[]): readonly number[] {
  if (raw.length === 0) throw new RangeError('Sheet detents must not be empty');
  const unique = [...new Set(raw)].sort((a, b) => a - b);
  return Object.freeze(unique);
}

function nearestIndex(detents: readonly number[], target: number): number {
  let best = 0;
  let bestDist = Math.abs(detents[0]! - target);
  for (let i = 1; i < detents.length; i += 1) {
    const dist = Math.abs(detents[i]! - target);
    if (dist < bestDist) {
      best = i;
      bestDist = dist;
    }
  }
  return best;
}

export function createInitialSheetDetentsState(options: SheetDetentsOptions = {}): SheetDetentsState {
  const detents = normalizeDetents(options.detents ?? [0, 0.5, 0.9]);
  let index: number;
  if (options.initialIndex !== undefined) {
    if (!Number.isInteger(options.initialIndex)) throw new RangeError('initialIndex must be an integer');
    index = Math.min(detents.length - 1, Math.max(0, options.initialIndex));
  } else if (options.initialDetent !== undefined) {
    if (!Number.isFinite(options.initialDetent)) throw new RangeError('initialDetent must be a finite number');
    index = nearestIndex(detents, options.initialDetent);
  } else {
    index = detents.length > 1 && detents[0] === 0 ? 1 : 0;
  }
  return { detents, index, position: detents[index]!, dragging: false };
}

export function reduceSheetDetents(
  state: SheetDetentsState,
  event: SheetDetentsEvent,
  velocityThreshold = 450,
): TransitionEnvelope<SheetDetentsState, SheetDetentsEvent> {
  switch (event.type) {
    case 'DRAG': {
      if (!Number.isFinite(event.position)) return unchanged(state, event);
      if (state.dragging && event.position === state.position) return unchanged(state, event);
      const direction = (Math.sign(event.position - state.position) || 0) as -1 | 0 | 1;
      return {
        prev: state,
        next: { ...state, position: event.position, dragging: true },
        event,
        changed: true,
        direction,
      };
    }
    case 'RELEASE': {
      const from = event.position !== undefined && Number.isFinite(event.position) ? event.position : state.position;
      const vy = event.velocity?.y ?? 0;
      const targetPos = projectToDetent(from, vy, state.detents, velocityThreshold);
      const nextIdx = nearestIndex(state.detents, targetPos);
      const snapped = state.detents[nextIdx]!;
      const direction = (Math.sign(snapped - from) || Math.sign(snapped - state.position) || 0) as -1 | 0 | 1;
      const next: SheetDetentsState = { detents: state.detents, index: nextIdx, position: snapped, dragging: false };
      const changed = state.dragging || state.index !== nextIdx || state.position !== snapped;
      if (!changed) return unchanged(state, event);
      return {
        prev: state,
        next,
        event,
        changed: true,
        direction,
        velocity: event.velocity,
        haptic: snapped <= 0 ? 'drop' : 'selection',
      };
    }
    case 'SNAP_TO': {
      if (event.index !== undefined && !Number.isInteger(event.index)) return unchanged(state, event);
      if (event.index === undefined && event.detent !== undefined && !Number.isFinite(event.detent)) return unchanged(state, event);
      const nextIdx =
        event.index !== undefined
          ? Math.min(state.detents.length - 1, Math.max(0, event.index))
          : event.detent !== undefined
            ? nearestIndex(state.detents, event.detent)
            : state.index;
      const snapped = state.detents[nextIdx]!;
      if (!state.dragging && nextIdx === state.index && snapped === state.position) return unchanged(state, event);
      const direction = (Math.sign(snapped - state.position) || 0) as -1 | 0 | 1;
      return {
        prev: state,
        next: { detents: state.detents, index: nextIdx, position: snapped, dragging: false },
        event,
        changed: true,
        direction,
        haptic: snapped <= 0 ? 'drop' : 'selection',
      };
    }
    case 'DISMISS': {
      const dismissIdx = state.detents[0] === 0 ? 0 : nearestIndex(state.detents, 0);
      const dismissPos = state.detents[0] === 0 ? 0 : Math.min(0, state.detents[dismissIdx]!);
      if (!state.dragging && state.position === dismissPos && state.index === dismissIdx) return unchanged(state, event);
      return {
        prev: state,
        next: { detents: state.detents, index: dismissIdx, position: dismissPos, dragging: false },
        event,
        changed: true,
        direction: -1,
        velocity: event.velocity,
        haptic: 'drop',
      };
    }
  }
}

export function createSheetDetentsMachine(options: SheetDetentsOptions = {}): MachineStore<SheetDetentsState, SheetDetentsEvent> {
  const threshold = options.velocityThreshold ?? 450;
  return createMachineStore(
    createInitialSheetDetentsState(options),
    (state, event) => reduceSheetDetents(state, event, threshold),
  );
}
