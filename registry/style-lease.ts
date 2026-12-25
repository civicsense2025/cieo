/* Per-lease inline style ownership shared by track and the motion primitives. */
export type StyleLease = {
  write(property: string, value: string): boolean;
  restore(property: string): void;
  release(property: string): void;
  restoreAll(): void;
};

type OwnedStyle = { saved: string; savedPriority: string; written: string; writtenPriority: string; owned: boolean };

/* Writes are owned until the host changes the property; restore only touches properties the lease still owns. */
export function styleLease(el: Element): StyleLease {
  const s = (el as HTMLElement).style;
  const props = new Map<string, OwnedStyle>();
  const read = (p: string) => ({ value: s.getPropertyValue(p), priority: s.getPropertyPriority(p) });
  const write = (p: string, value: string): boolean => {
    if (!p.startsWith('--') && /[A-Z]/.test(p)) throw new TypeError(`styleLease requires a CSS property name, got '${p}'`);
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
  const release = (p: string): void => {
    const rec = props.get(p);
    if (rec) rec.owned = false;
  };
  const restoreAll = (): void => { for (const p of props.keys()) restore(p); };
  return { write, restore, release, restoreAll };
}
