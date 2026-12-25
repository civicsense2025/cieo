'use client';
import type { PrimitivePartProps } from '../parts.js';
import { customizePart } from '../customization.js';
// src/primitives/Calendar/Calendar.tsx
/* Calendar. Month grid for picking one ISO date. Flat group semantics (role=group, no grid roles); day buttons report selection via aria-pressed. */
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export interface CalendarProps {
  className?: string;
  slotProps?: { root?: PrimitivePartProps; weekday?: PrimitivePartProps; blank?: PrimitivePartProps; day?: PrimitivePartProps };

  /** Full year (e.g. 2026). Required. */
  year: number;
  /** Month of year, 1-12. Required. */
  month: number;
  /** Selected day as an ISO date (YYYY-MM-DD). Optional. */
  selected?: string;
  /** Called with the ISO date when a day is picked. Optional. */
  onSelect?: (iso: string) => void;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function padYear(n: number) {
  return String(n).padStart(4, '0');
}

/* Explicit full-year UTC dates: the numeric Date constructor maps years 0-99 to 1900-1999. */
function utcDate(year: number, monthIndex: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

export function Calendar({ className, slotProps, year, month, selected, onSelect }: CalendarProps) {
  const safeYear = Number.isFinite(year) ? Math.min(9999, Math.max(1, Math.trunc(year))) : new Date().getFullYear();
  const safeMonth = Number.isFinite(month) ? Math.min(12, Math.max(1, Math.trunc(month))) : 1;
  const daysInMonth = utcDate(safeYear, safeMonth, 0).getUTCDate();
  const leadBlanks = utcDate(safeYear, safeMonth - 1, 1).getUTCDay();
  const days: Array<string | null> = [
    ...Array<null>(leadBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${padYear(safeYear)}-${pad(safeMonth)}-${pad(i + 1)}`),
  ];
  return (
    <div role="group" aria-label={`${padYear(safeYear)}-${pad(safeMonth)}`} className="cieo cieo-p-calendar" {...customizePart(slotProps?.root, "cieo cieo-p-calendar", undefined, className)}>
      {WEEKDAYS.map((d) => (
        <span key={d} className="cieo-p-calendar-weekday" aria-hidden="true" {...customizePart(slotProps?.weekday, "cieo-p-calendar-weekday")}>
          {d}
        </span>
      ))}
      {days.map((iso, i) =>
        iso === null ? (
          <span key={`blank-${i}`} className="cieo-p-calendar-blank" aria-hidden="true" {...customizePart(slotProps?.blank, "cieo-p-calendar-blank")} />
        ) : (
          <button key={iso} type="button" className="cieo-p-calendar-day" aria-pressed={selected === iso} aria-label={iso} onClick={() => onSelect?.(iso)} {...customizePart(slotProps?.day, "cieo-p-calendar-day")}>
            {Number(iso.slice(8))}
          </button>
        ),
      )}
    </div>
  );
}
