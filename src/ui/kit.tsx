import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { CrossIcon } from './icons';

/** Shared building blocks: buttons, chips, sheets and form fields. */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'yes' | 'no' | 'plain' | 'ghost' | 'danger' | 'dark';
  size?: 'lg' | 'md' | 'sm';
  icon?: ReactNode;
  block?: boolean;
};

export function Button({ variant = 'plain', size = 'md', icon, block, className = '', children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={`btn btn--${variant} btn--${size}${block ? ' btn--block' : ''} ${className}`.trim()}
      {...rest}
    >
      {icon}
      {children !== undefined && children !== null && <span className="btn__label">{children}</span>}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" className={`iconbtn ${className}`.trim()} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
}

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'muted' | 'brand';

export function StatusChip({ tone = 'muted', icon, children, title }: { tone?: Tone; icon?: ReactNode; children: ReactNode; title?: string }) {
  return (
    <span className={`chip chip--${tone}`} title={title}>
      {icon}
      <span>{children}</span>
    </span>
  );
}

/**
 * Where an answer came from, as a small silent tag: an icon only. The words are
 * there for a screen reader and on a long press or hover, never written out in
 * the reply or spoken; the technician hears and reads only the solution.
 */
export function SourceTag({ tone = 'muted', icon, label }: { tone?: Tone; icon: ReactNode; label: string }) {
  return (
    <span className={`srctag srctag--${tone}`} title={label} role="img" aria-label={label}>
      {icon}
      <span className="sr-only" data-testid="provenance">
        {label}
      </span>
    </span>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

interface SheetProps {
  title: string;
  subtitle?: string;
  closeLabel: string;
  onClose(): void;
  children: ReactNode;
  footer?: ReactNode;
  testId?: string;
}

/** A bottom sheet on phones, a centred dialog on wider screens. */
export function Sheet({ title, subtitle, closeLabel, onClose, children, footer, testId }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="sheet" role="presentation">
      <div className="sheet__backdrop" onClick={onClose} />
      <div className="sheet__panel" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} data-testid={testId}>
        <div className="sheet__grip" aria-hidden="true" />
        <header className="sheet__head">
          <div>
            <h2 className="sheet__title">{title}</h2>
            {subtitle && <p className="sheet__sub">{subtitle}</p>}
          </div>
          <IconButton label={closeLabel} onClick={onClose} className="iconbtn--soft">
            <CrossIcon size={20} />
          </IconButton>
        </header>
        <div className="sheet__body">{children}</div>
        {footer && <footer className="sheet__foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Toast({ text }: { text: string }) {
  return (
    <div className="toast" role="status" aria-live="polite">
      {text}
    </div>
  );
}

/** A label and a value, used on cards and sheets. Empty values are shown as missing, never invented. */
export function Row({ label, value, missing, strong }: { label: string; value?: ReactNode; missing: string; strong?: boolean }) {
  const empty = value === undefined || value === null || value === '';
  return (
    <div className="row">
      <span className="row__label">{label}</span>
      <span className={`row__value${empty ? ' row__value--missing' : ''}${strong ? ' row__value--strong' : ''}`}>{empty ? missing : value}</span>
    </div>
  );
}
