/** Big −/+ stepper with direct typing. */
import { useId } from 'react';
import { num } from '../engine/num';
import type { Num } from '../engine/types';
import { FieldShell } from './Field';
import { Icon } from './Icon';
import s from './Stepper.module.css';

export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 100000,
  step = 1,
  help,
  hint,
  warn,
  unit,
  testId,
}: {
  label: string;
  value: Num;
  onChange(v: string): void;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
  hint?: React.ReactNode;
  warn?: React.ReactNode;
  unit?: string;
  testId?: string;
}) {
  const id = useId();
  const n = Math.round(num(value));
  const set = (v: number) => onChange(String(Math.min(max, Math.max(min, v))));
  return (
    <FieldShell label={label} help={help} hint={hint} warn={warn} id={id}>
      <div className={s.wrap}>
        <button
          type="button"
          className={s.btn}
          aria-label={`Decrease ${label.toLowerCase()}`}
          onClick={() => set(n - step)}
          disabled={n <= min}
        >
          <Icon name="minus" />
        </button>
        <div className={s.mid}>
          <input
            id={id}
            className={`${s.input} num`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={String(value ?? '')}
            data-testid={testId}
            aria-describedby={warn ? `${id}-warn` : hint ? `${id}-hint` : undefined}
            onFocus={(e) => {
              const el = e.currentTarget;
              requestAnimationFrame(() => document.activeElement === el && el.select());
            }}
            onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
          />
          {unit ? (
            <span className={s.unit} aria-hidden="true">
              {unit}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className={s.btn}
          aria-label={`Increase ${label.toLowerCase()}`}
          onClick={() => set(n + step)}
          disabled={n >= max}
        >
          <Icon name="plus" />
        </button>
      </div>
    </FieldShell>
  );
}
