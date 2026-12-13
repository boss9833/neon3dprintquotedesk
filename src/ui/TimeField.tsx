/**
 * Print time as two wheel-style columns (hours, minutes). Tap the faded
 * value above/below, drag up or down, or type straight into the middle.
 */
import { useId, useRef } from 'react';
import { num } from '../engine/num';
import type { Num } from '../engine/types';
import { HelpButton } from './Help';
import s from './TimeField.module.css';

function Wheel({
  label,
  unit,
  value,
  onStep,
  onType,
  max,
  wrap,
  testId,
}: {
  label: string;
  unit: string;
  value: Num;
  onStep(d: number): void;
  onType(v: string): void;
  max: number;
  wrap?: boolean;
  testId?: string;
}) {
  const n = Math.max(0, Math.round(num(value)));
  const word = unit === 'h' ? 'hours' : 'minutes';
  const drag = useRef<{ y: number; acc: number } | null>(null);
  const prev = n > 0 ? n - 1 : null;
  const next = n < max ? n + 1 : wrap ? 0 : null;
  return (
    <div
      className={s.wheel}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        drag.current = { y: e.clientY, acc: 0 };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || e.buttons === 0) return;
        const dy = e.clientY - d.y;
        if (Math.abs(dy) > 22) {
          onStep(dy < 0 ? 1 : -1);
          d.y = e.clientY;
          d.acc++;
        }
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <button
        type="button"
        className={s.ghost}
        aria-label={next === null ? `More ${word}` : `Set ${next} ${word}`}
        data-testid={testId ? `${testId}-up` : undefined}
        onClick={(e) => {
          if (drag.current?.acc) return e.preventDefault();
          onStep(1);
        }}
        disabled={next === null}
      >
        <span aria-hidden="true">{next ?? ''}</span>
      </button>
      <div className={s.band}>
        <input
          className={`${s.input} num`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={label}
          value={String(value ?? '')}
          data-testid={testId}
          onFocus={(e) => {
            const el = e.currentTarget;
            requestAnimationFrame(() => document.activeElement === el && el.select());
          }}
          onChange={(e) => onType(e.target.value.replace(/[^\d]/g, ''))}
        />
        <span className={s.unit} aria-hidden="true">
          {unit}
        </span>
      </div>
      <button
        type="button"
        className={s.ghost}
        aria-label={prev === null ? `Fewer ${word}` : `Set ${prev} ${word}`}
        data-testid={testId ? `${testId}-down` : undefined}
        onClick={() => onStep(-1)}
        disabled={prev === null}
      >
        <span aria-hidden="true">{prev ?? ''}</span>
      </button>
    </div>
  );
}

export function TimeField({ h, m, onChange }: { h: Num; m: Num; onChange(h: string, m: string): void }) {
  const id = useId();
  const hn = Math.max(0, Math.round(num(h)));
  const mn = Math.max(0, Math.round(num(m)));
  const stepMin = (d: number) => {
    let H = hn;
    let M = mn + d;
    if (M > 59) {
      M = 0;
      H += 1;
    } else if (M < 0) {
      if (H > 0) {
        M = 59;
        H -= 1;
      } else M = 0;
    }
    onChange(String(H), String(M));
  };
  return (
    <div className={s.field} role="group" aria-labelledby={id}>
      <div className={s.labelRow}>
        <span id={id} className={s.label}>
          Print time per plate
        </span>
        <HelpButton k="time" label="print time" />
      </div>
      <div className={s.wheels}>
        <Wheel
          label="Print time, hours"
          unit="h"
          value={h}
          max={999}
          testId="ph"
          onStep={(d) => onChange(String(Math.max(0, hn + d)), String(m))}
          onType={(v) => onChange(v, String(m))}
        />
        <span className={s.colon} aria-hidden="true">
          :
        </span>
        <Wheel
          label="Print time, minutes"
          unit="min"
          value={m}
          max={59}
          wrap
          testId="pm"
          onStep={stepMin}
          onType={(v) => onChange(String(h), v)}
        />
      </div>
    </div>
  );
}
