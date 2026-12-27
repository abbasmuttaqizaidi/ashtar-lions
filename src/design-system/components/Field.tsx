import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
}

export function InputField({
  label,
  hint,
  leftAdornment,
  rightAdornment,
  id,
  className = '',
  ...props
}: InputFieldProps) {
  return (
    <div className="min-w-0">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-bold text-ink uppercase tracking-wide mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative min-w-0">
        {leftAdornment && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle flex items-center pointer-events-none">
            {leftAdornment}
          </div>
        )}
        <input
          id={id}
          className={`w-full min-w-0 max-w-full min-h-[46px] rounded-xl border border-border bg-canvas text-base sm:text-sm font-medium text-ink placeholder:text-ink-subtle focus:bg-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 ${
            leftAdornment ? 'pl-10' : 'px-3.5'
          } ${rightAdornment ? 'pr-11' : 'pr-3.5'} ${className}`}
          {...props}
        />
        {rightAdornment && (
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
            {rightAdornment}
          </div>
        )}
      </div>
      {hint && <p className="text-[11px] text-ink-muted mt-1">{hint}</p>}
    </div>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  leftAdornment?: ReactNode;
  children: ReactNode;
}

export function SelectField({
  label,
  leftAdornment,
  id,
  children,
  className = '',
  ...props
}: SelectFieldProps) {
  return (
    <div className="min-w-0">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-bold text-ink uppercase tracking-wide mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center min-w-0">
        {leftAdornment && (
          <div className="absolute left-3 text-ink-subtle pointer-events-none flex items-center">
            {leftAdornment}
          </div>
        )}
        <select
          id={id}
          className={`w-full min-w-0 max-w-full min-h-[44px] rounded-xl border border-border bg-canvas text-base sm:text-xs font-bold text-ink focus:bg-surface focus:border-primary focus:outline-none [&>option]:bg-surface [&>option]:text-ink ${
            leftAdornment ? 'pl-9 pr-3' : 'px-3'
          } ${className}`}
          {...props}
        >
          {children}
        </select>
      </div>
    </div>
  );
}

interface CheckboxFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
}

export function CheckboxField({ label, className = '', ...props }: CheckboxFieldProps) {
  return (
    <label
      className={`flex items-center gap-2.5 pt-1 text-xs font-semibold text-ink cursor-pointer select-none ${className}`}
    >
      <input
        type="checkbox"
        className="w-4 h-4 rounded border-border accent-primary"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
