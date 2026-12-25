// Minimal React hook runtime for exercising a single function component without a DOM.
export let current = null;
let nextId = 0;

export function useRef(init) {
  const inst = current;
  const i = inst.cursor++;
  if (inst.hooks[i] === undefined) inst.hooks[i] = { current: init };
  return inst.hooks[i];
}

export function useState(init) {
  const inst = current;
  const i = inst.cursor++;
  if (inst.hooks[i] === undefined) inst.hooks[i] = { v: typeof init === 'function' ? init() : init };
  const slot = inst.hooks[i];
  return [slot.v, (nv) => {
    const next = typeof nv === 'function' ? nv(slot.v) : nv;
    if (!Object.is(next, slot.v)) { slot.v = next; inst.dirty = true; }
  }];
}

export function useEffect(create, deps) {
  const inst = current;
  const i = inst.cursor++;
  let rec = inst.hooks[i];
  if (rec === undefined) {
    rec = { create, deps, cleanup: undefined, prevDeps: undefined };
    inst.hooks[i] = rec;
    inst.effects.push(rec);
  } else {
    rec.create = create;
    rec.deps = deps;
  }
}

export const useLayoutEffect = useEffect;

export function useId() {
  const inst = current;
  const i = inst.cursor++;
  if (inst.hooks[i] === undefined) inst.hooks[i] = 'r' + nextId++;
  return inst.hooks[i];
}

export function useCallback(fn) { return fn; }
export function useMemo(fn) { return fn(); }
export function createContext(value) { return { Provider: 'Provider', _currentValue: value }; }
export function useContext(ctx) { return ctx?._currentValue; }
export function Children() { return null; }
export function cloneElement(el) { return el; }
export function isValidElement(el) { return Boolean(el && typeof el === 'object' && 'type' in el); }

export function forwardRef(fn) { return fn; }
export function jsx(type, props) { return { type, props }; }
export const jsxs = jsx;
export const Fragment = 'fragment';
export function jsxDEV(type, props) { return { type, props }; }

function depsChanged(a, b) {
  if (a === undefined || b === undefined) return true;
  if (a.length !== b.length) return true;
  return a.some((d, k) => !Object.is(d, b[k]));
}

function renderOnce(inst, type, props) {
  inst.cursor = 0;
  current = inst;
  try {
    inst.tree = type(props, null);
  } finally {
    current = null;
  }
}

function runEffects(inst) {
  for (const rec of inst.effects) {
    if (rec.prevDeps === undefined || depsChanged(rec.deps, rec.prevDeps)) {
      try { rec.cleanup?.(); } finally { rec.cleanup = undefined; }
      rec.cleanup = rec.create?.() ?? undefined;
      rec.prevDeps = rec.deps;
    }
  }
}

export function render(type, props) {
  const inst = { hooks: [], effects: [], cursor: 0, dirty: false, tree: null };
  renderOnce(inst, type, props);
  return inst.tree;
}

export function mount(type, props) {
  const inst = { hooks: [], effects: [], cursor: 0, dirty: false, tree: null };
  renderOnce(inst, type, props);
  runEffects(inst);
  while (inst.dirty) {
    inst.dirty = false;
    renderOnce(inst, type, props);
    runEffects(inst);
  }
  return inst;
}

export function update(inst, type, props) {
  renderOnce(inst, type, props);
  runEffects(inst);
  while (inst.dirty) {
    inst.dirty = false;
    renderOnce(inst, type, props);
    runEffects(inst);
  }
  return inst;
}
