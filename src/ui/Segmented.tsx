/** Segmented control (a radio group that looks like joined buttons). */
import { useId, useRef } from 'react';
import { HelpButton } from './Help';
import s from './Segmented.module.css';

export interface SegOption<T extends string> {
  value: T;
  label: string;
  sub?: string;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  help,
  quietLabel,
  stack,
  testId,
}: {
  label: string;
  value: T;
  options: SegOption<T>[];
  onChange(v: T): void;
  help?: string;
  quietLabel?: boolean;
  /** stack options vertically (long labels on phones) */
  stack?: boolean;
  testId?: string;
}) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const move = (d: number) => {
    const n = (idx + d + options.length) % options.length;
    onChange(options[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div className={s.field}>
      <div className={`${s.labelRow} ${quietLabel ? 'visually-hidden' : ''}`}>
        <span id={id} className={s.label}>
          {label}
        </span>
        {help ? <HelpButton k={help} label={label} /> : null}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className={`${s.group} ${stack ? s.stack : ''}`}
        data-testid={testId}
        style={stack ? undefined : { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o, i) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-value={o.value}
              className={`${s.opt} ${on ? s.on : ''}`}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  move(1);
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  move(-1);
                }
              }}
            >
              <span className={s.optLabel}>{o.label}</span>
              {o.sub ? <span className={s.optSub}>{o.sub}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
