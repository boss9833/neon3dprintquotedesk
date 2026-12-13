import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon';
import s from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'onNavy';

export function Button({
  variant = 'secondary',
  icon,
  block,
  small,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  icon?: string;
  block?: boolean;
  small?: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`${s.btn} ${s[variant]} ${block ? s.block : ''} ${small ? s.small : ''} ${className ?? ''}`}
    >
      {icon ? <Icon name={icon} size={20} /> : null}
      {children != null ? <span>{children}</span> : null}
    </button>
  );
}

export function LinkButton({
  href,
  children,
  icon = 'external',
}: {
  href: string;
  children: ReactNode;
  icon?: string;
}) {
  return (
    <a className={`${s.btn} ${s.quiet} ${s.small}`} href={href} target="_blank" rel="noopener noreferrer">
      <span>{children}</span>
      <Icon name={icon} size={16} />
    </a>
  );
}
