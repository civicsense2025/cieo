/* Small CSSOM behavioral fixture: kebab-case property names for setProperty/getPropertyValue/removeProperty,
   camelCase JS accessors, priorities, and the serialization browsers apply to the values the lease writes. */
const PROPERTIES = new Set(['transform', 'transform-origin', 'border-radius', 'height', 'width', 'overflow', 'opacity', 'will-change']);

const trimNum = (n) => String(Number(n));
const px = (token) => {
  if (token === '0') return '0px';
  const m = token.match(/^(-?\d*\.?\d+)px$/);
  return m ? `${trimNum(m[1])}px` : token;
};
const serializeTransform = (value) => value
  .replace(/(-?\d*\.?\d+)px/g, (_, n) => `${trimNum(n)}px`)
  .replace(/(translate3d\([^)]*?)\b0(?=\s*\))/, '$10px')
  .replace(/(-?\d*\.?\d+)(?=[,)])/g, (_, n) => trimNum(n));

function serialize(name, value) {
  const v = value.trim();
  if (name === 'transform-origin') {
    const tokens = v.split(/\s+/).filter(Boolean).map(px);
    if (tokens.length === 1 && tokens[0] === 'center') return 'center center';
    return tokens.join(' ');
  }
  if (name === 'border-radius') {
    const sides = v.split('/').map((side) => side.trim().split(/\s+/).filter(Boolean).map(px).join(' '));
    return sides.length === 2 && sides[0] === sides[1] ? sides[0] : sides.join(' / ');
  }
  if (name === 'height' || name === 'width') return px(v);
  if (name === 'opacity') return Number.isFinite(Number(v)) ? String(Number(v)) : v;
  if (name === 'transform') return serializeTransform(v);
  return v;
}

const camelToKebab = (key) => key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const isPropertyName = (name) => PROPERTIES.has(name) || /^--[A-Za-z0-9_-]+$/.test(name);

export function cssomStyle(initial = {}) {
  const props = new Map();
  const api = {
    getPropertyValue(name) { return props.get(name)?.value ?? ''; },
    getPropertyPriority(name) { return props.get(name)?.priority ?? ''; },
    setProperty(name, value, priority = '') {
      if (typeof name !== 'string' || !isPropertyName(name)) return;
      if (value === '' || value === null || value === undefined) { props.delete(name); return; }
      props.set(name, { value: serialize(name, String(value)), priority: String(priority).toLowerCase() === 'important' ? 'important' : '' });
    },
    removeProperty(name) {
      const old = props.get(name)?.value ?? '';
      props.delete(name);
      return old;
    },
  };
  for (const [name, value] of Object.entries(initial)) api.setProperty(name, value);
  return new Proxy(api, {
    get(target, key) {
      if (typeof key !== 'string' || key in target) return target[key];
      const kebab = camelToKebab(key);
      return isPropertyName(kebab) ? target.getPropertyValue(kebab) : undefined;
    },
    set(target, key, value) {
      if (typeof key !== 'string') return false;
      const kebab = camelToKebab(key);
      if (!isPropertyName(kebab)) return false;
      target.setProperty(kebab, value);
      return true;
    },
  });
}
