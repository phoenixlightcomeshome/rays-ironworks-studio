import { useEffect, useRef } from 'react';

export interface SpinbuttonInputProps {
  value: number;
  onCommit: (val: number) => void;
  min?: number;
  max?: number;
  step?: number | 'any';
  decimals?: number;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

function formatNumeric(val: number, decimals?: number): string {
  if (!Number.isFinite(val)) return '';
  if (typeof decimals === 'number') {
    return String(+val.toFixed(decimals));
  }
  return String(val);
}

/**
 * Controlled-sync numeric spinbutton that preserves user keystrokes while
 * focused (select-all on focus, no mid-typing clamping or cursor reset) and
 * syncs to external state changes (sliders, presets, paired unit conversions).
 */
export function SpinbuttonInput({
  value,
  onCommit,
  min,
  max,
  step = 'any',
  decimals,
  placeholder,
  className,
  ariaLabel,
}: SpinbuttonInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const focusedRef = useRef(false);
  const justFocusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current && inputRef.current) {
      inputRef.current.value = formatNumeric(value, decimals);
    }
  }, [value, decimals]);

  const clampValue = (v: number) => {
    let next = v;
    if (typeof min === 'number') next = Math.max(min, next);
    if (typeof max === 'number') next = Math.min(max, next);
    return next;
  };

  return (
    <input
      ref={inputRef}
      type="number"
      min={min}
      max={max}
      step={step}
      defaultValue={formatNumeric(value, decimals)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
      onFocus={(e) => {
        focusedRef.current = true;
        justFocusedRef.current = true;
        const el = e.currentTarget;
        el.select();
        queueMicrotask(() => {
          if (document.activeElement === el) {
            el.select();
          }
        });
      }}
      onMouseUp={(e) => {
        if (justFocusedRef.current) {
          e.preventDefault();
          e.currentTarget.select();
          justFocusedRef.current = false;
        }
      }}
      onKeyDown={() => {
        justFocusedRef.current = false;
      }}
      onChange={(e) => {
        const raw = e.currentTarget.value;
        if (raw.trim() === '') return;
        const parsed = parseFloat(raw);
        if (!Number.isFinite(parsed)) return;
        if (typeof min === 'number' && parsed < min) return;
        if (typeof max === 'number' && parsed > max) return;
        onCommit(parsed);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        justFocusedRef.current = false;
        const raw = e.currentTarget.value.trim();
        const parsed = parseFloat(raw);
        if (raw !== '' && Number.isFinite(parsed)) {
          const clamped = clampValue(parsed);
          onCommit(clamped);
          e.currentTarget.value = formatNumeric(clamped, decimals);
        } else {
          e.currentTarget.value = formatNumeric(value, decimals);
        }
      }}
    />
  );
}
