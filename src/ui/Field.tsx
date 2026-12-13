/** Labelled form controls. Every control has a visible label; "?" sits beside it. */
import { useId, type ReactNode } from 'react';
import type { Num } from '../engine/types';
import { HelpButton } from './Help';
import s from './Field.module.css';

interface Base {
  label: string;
  help?: string;
  hint?: ReactNode;
  warn?: ReactNode;
  className?: string;
  /** label rendered for screen readers only */
  quietLabel?: boolean;
}

export function FieldShell({
  label,
  help,
  hint,
  warn,
  className,
  quietLabel,
  id,
  children,
  aside,
}: Base & { id: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className={`${s.field} ${className ?? ''}`}>
      <div className={`${s.labelRow} ${quietLabel ? 'visually-hidden' : ''}`}>
        <label htmlFor={id} className={s.label}>
          {label}
        </label>
        {help ? <HelpButton k={help} label={label} /> : null}
        {aside ? <span className={s.aside}>{aside}</span> : null}
      </div>
      {children}
      {warn ? (
        <p className={s.warn} id={`${id}-warn`}>
          {warn}
        </p>
      ) : hint ? (
        <p className={s.hint} id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const selectAll = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
  const el = e.currentTarget;
  requestAnimationFrame(() => {
    try {
      if (document.activeElement === el) el.select();
    } catch {
      /* ignore */
    }
  });
};

export function TextField({
  value,
  onChange,
  type = 'text',
  inputMode,
  autoComplete = 'off',
  upper,
  maxLength,
  placeholder,
  multiline,
  testId,
  ...base
}: Base & {
  value: string;
  onChange(v: string): void;
  type?: 'text' | 'email' | 'tel' | 'password';
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  upper?: boolean;
  maxLength?: number;
  placeholder?: string;
  multiline?: boolean;
  testId?: string;
}) {
  const id = useId();
  const describedBy = base.warn ? `${id}-warn` : base.hint ? `${id}-hint` : undefined;
  return (
    <FieldShell {...base} id={id}>
      {multiline ? (
        <textarea
          id={id}
          className={`${s.input} ${s.area}`}
          value={value}
          rows={3}
          placeholder={placeholder}
          aria-describedby={describedBy}
          data-testid={testId}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          className={`${s.input} ${upper ? s.upper : ''}`}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          autoCapitalize={upper ? 'characters' : undefined}
          spellCheck={false}
          maxLength={maxLength}
          placeholder={placeholder}
          value={value}
          aria-describedby={describedBy}
          aria-invalid={base.warn ? true : undefined}
          data-testid={testId}
          onChange={(e) => onChange(upper ? e.target.value.toUpperCase() : e.target.value)}
        />
      )}
    </FieldShell>
  );
}

export function NumberField({
  value,
  onChange,
  prefix,
  suffix,
  integer,
  placeholder,
  testId,
  ...base
}: Base & {
  value: Num;
  onChange(v: string): void;
  prefix?: string;
  suffix?: string;
  integer?: boolean;
  placeholder?: string;
  testId?: string;
}) {
  const id = useId();
  const describedBy = base.warn ? `${id}-warn` : base.hint ? `${id}-hint` : undefined;
  return (
    <FieldShell {...base} id={id}>
      <div className={s.affix}>
        {prefix ? (
          <span className={s.prefix} aria-hidden="true">
            {prefix}
          </span>
        ) : null}
        <input
          id={id}
          className={`${s.input} num ${prefix ? s.hasPrefix : ''} ${suffix ? s.hasSuffix : ''}`}
          type="text"
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          enterKeyHint="next"
          value={String(value ?? '')}
          placeholder={placeholder}
          aria-describedby={describedBy}
          data-testid={testId}
          onFocus={selectAll}
          onChange={(e) => onChange(e.target.value.replace(',', '.'))}
        />
        {suffix ? (
          <span className={s.suffix} aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>
    </FieldShell>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  testId,
  ...base
}: Base & { value: string; onChange(v: string): void; options: { value: string; label: string }[]; testId?: string }) {
  const id = useId();
  return (
    <FieldShell {...base} id={id}>
      <div className={s.selectWrap}>
        <select
          id={id}
          className={`${s.input} ${s.select}`}
          value={value}
          data-testid={testId}
          onChange={(e) => onChange(e.target.value)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </FieldShell>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  help,
  testId,
}: {
  label: string;
  checked: boolean;
  onChange(v: boolean): void;
  help?: string;
  testId?: string;
}) {
  const id = useId();
  return (
    <div className={s.toggleRow}>
      <label htmlFor={id} className={s.toggleLabel}>
        {label}
      </label>
      {help ? <HelpButton k={help} label={label} /> : null}
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={s.switch}
        checked={checked}
        data-testid={testId}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  );
}
