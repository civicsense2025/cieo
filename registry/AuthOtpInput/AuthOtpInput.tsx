'use client';
/* AuthOtpInput. Digit boxes acknowledge entry on snap; paste and keyboard behavior stay native and accessible. */
import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { AuthMotionMessage } from '../auth-shared.js';
import type { PrimitivePartProps } from '../parts.js';
import { customizePart } from '../customization.js';

export interface AuthOtpInputProps {
  className?: string;
  slotProps?: { root?: PrimitivePartProps; label?: PrimitivePartProps; boxes?: PrimitivePartProps; input?: PrimitivePartProps };

  id: string;
  /** Number of boxes, 4-8. Defaults to 6. */
  length?: number;
  label?: string;
  error?: string;
  disabled?: boolean;
  style?: CSSProperties;
  /** Fires once the last box fills. */
  onComplete?: (code: string) => void;
  onChange?: (code: string) => void;
}

export function AuthOtpInput({ className, slotProps, id, length = 6, label = 'Verification code', error, disabled, style, onComplete, onChange }: AuthOtpInputProps) {
  const count = Number.isFinite(length) ? Math.min(12, Math.max(1, Math.trunc(length))) : 6;
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: count }, () => ''));
  const lastCompletedRef = useRef<string | null>(null);
  if (digits.length !== count) {
    setDigits(Array.from({ length: count }, (_, i) => digits[i] ?? ''));
    lastCompletedRef.current = null;
  }
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const describedBy = error ? `${id}-error` : undefined;

  const commit = (next: string[]) => {
    setDigits(next);
    const code = next.join('');
    onChange?.(code);
    if (next.every(d => d !== '')) {
      if (lastCompletedRef.current !== code) {
        lastCompletedRef.current = code;
        onComplete?.(code);
      }
    } else {
      lastCompletedRef.current = null;
    }
  };
  const focusBox = (i: number) => boxes.current[Math.max(0, Math.min(count - 1, i))]?.focus();

  const onPasteText = (text: string, start: number) => {
    const clean = text.replace(/\D/g, '').slice(0, count - start);
    if (!clean) return;
    const next = [...digits];
    for (let k = 0; k < clean.length; k += 1) next[start + k] = clean[k];
    commit(next);
    focusBox(start + clean.length);
  };

  return (
    <span className="cieo cieo-auth-otp-input" data-invalid={error ? 'true' : undefined} style={style} role="group" aria-labelledby={`${id}-label`} {...customizePart(slotProps?.root, "cieo cieo-auth-otp-input", style, className)}>
      <span className="cieo-auth-label" id={`${id}-label`} {...customizePart(slotProps?.label, "cieo-auth-label", undefined)}>{label}</span>
      <span className="cieo-auth-otp-boxes" {...customizePart(slotProps?.boxes, "cieo-auth-otp-boxes", undefined)}>
        {digits.map((d, i) => (
          <input
            key={i}
            id={`${id}-${i}`}
            ref={el => { boxes.current[i] = el; }}
            className="cieo-auth-otp-box"
            data-filled={d ? 'true' : undefined}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={d}
            disabled={disabled}
            aria-label={`Digit ${i + 1} of ${count}`}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            onChange={e => {
              const raw = e.target.value.replace(/\D/g, '');
              if (raw.length > 1) { onPasteText(raw, i); return; }
              const v = raw.slice(-1);
              if (!v && e.target.value) return;
              const next = [...digits];
              next[i] = v;
              commit(next);
              if (v) focusBox(i + 1);
            }}
            onKeyDown={e => {
              if (e.key === 'Backspace' && !digits[i]) focusBox(i - 1);
              else if (e.key === 'ArrowLeft') { e.preventDefault(); focusBox(i - 1); }
              else if (e.key === 'ArrowRight') { e.preventDefault(); focusBox(i + 1); }
            }}
            onPaste={e => { e.preventDefault(); onPasteText(e.clipboardData.getData('text'), i); }} {...customizePart(slotProps?.input, "cieo-auth-otp-box", undefined)}
          />
        ))}
      </span>
      <AuthMotionMessage id={`${id}-error`} className="cieo-auth-error" role="alert" value={error} />
    </span>
  );
}
