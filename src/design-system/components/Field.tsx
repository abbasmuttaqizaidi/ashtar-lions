import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type OptionHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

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
          className="block text-[11px] font-bold text-ink uppercase tracking-wide mb-1"
        >
          {label}
        </label>
      )}
      <div className="relative min-w-0">
        {leftAdornment && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle flex items-center pointer-events-none">
            {leftAdornment}
          </div>
        )}
        <input
          id={id}
          className={`w-full min-w-0 max-w-full min-h-[40px] rounded-xl border border-border bg-canvas text-base sm:text-sm font-medium text-ink placeholder:text-ink-subtle focus:bg-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 ${
            leftAdornment ? 'pl-9' : 'px-3'
          } ${rightAdornment ? 'pr-10' : 'pr-3'} ${className}`}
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

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  leftAdornment?: ReactNode;
  options?: SelectOption[];
  placeholder?: string;
  children?: ReactNode;
}

function flattenText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return flattenText(node.props.children);
  }
  return '';
}

function extractOptions(
  optionsProp: SelectOption[] | undefined,
  children: ReactNode
): SelectOption[] {
  if (optionsProp) return optionsProp;
  const parsed: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<OptionHTMLAttributes<HTMLOptionElement>>(child)) return;
    if (child.type === 'option') {
      const label = flattenText(child.props.children);
      const rawValue = child.props.value ?? label;
      parsed.push({
        value: String(rawValue),
        label,
        disabled: Boolean(child.props.disabled),
      });
    }
  });
  return parsed;
}

export function SelectField({
  label,
  leftAdornment,
  id,
  options: optionsProp,
  placeholder = 'Select an option',
  value,
  defaultValue,
  onChange,
  disabled = false,
  className = '',
  children,
  'aria-label': ariaLabel,
}: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const listboxId = `${fieldId}-listbox`;

  const options = useMemo(
    () => extractOptions(optionsProp, children),
    [optionsProp, children]
  );

  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? ''
  );
  const currentValue = isControlled ? String(value ?? '') : uncontrolledValue;

  const selectedOption = options.find((opt) => opt.value === currentValue);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [menuStyle, setMenuStyle] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const gap = 6;
    const spaceBelow = viewportHeight - rect.bottom - gap - 8;
    const spaceAbove = rect.top - gap - 8;
    const preferredMax = 240;

    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      120,
      Math.min(preferredMax, openUpward ? spaceAbove : spaceBelow)
    );

    const actualHeight = menuRef.current
      ? Math.min(maxHeight, menuRef.current.scrollHeight)
      : Math.min(maxHeight, Math.max(1, options.length) * 34 + 10);

    const top = openUpward
      ? Math.max(8, rect.top - gap - actualHeight)
      : rect.bottom + gap;

    setMenuStyle({
      top,
      left: rect.left,
      width: rect.width,
      maxHeight,
    });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(null);
      return;
    }
    updateMenuPosition();
    const frame = requestAnimationFrame(updateMenuPosition);
    return () => cancelAnimationFrame(frame);
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = (event: Event) => {
      if (
        event.type === 'scroll' &&
        menuRef.current &&
        event.target instanceof Node &&
        menuRef.current.contains(event.target)
      ) {
        return;
      }
      if (event.type === 'resize') {
        updateMenuPosition();
      } else {
        setOpen(false);
      }
    };

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updateMenuPosition]);

  const selectValue = (nextValue: string) => {
    if (!isControlled) {
      setUncontrolledValue(nextValue);
    }
    onChange?.({
      target: { value: nextValue },
      currentTarget: { value: nextValue },
    } as ChangeEvent<HTMLSelectElement>);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const findEnabledIndex = (start: number, direction: 1 | -1) => {
    if (options.length === 0) return -1;
    let idx = start;
    for (let i = 0; i < options.length; i++) {
      idx = (idx + direction + options.length) % options.length;
      if (!options[idx].disabled) return idx;
    }
    return -1;
  };

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const selectedIdx = options.findIndex(
          (opt) => opt.value === currentValue && !opt.disabled
        );
        setActiveIndex(
          selectedIdx >= 0 ? selectedIdx : options.findIndex((o) => !o.disabled)
        );
      }
      return next;
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) {
        const selectedIdx = options.findIndex(
          (opt) => opt.value === currentValue && !opt.disabled
        );
        setActiveIndex(
          selectedIdx >= 0 ? selectedIdx : findEnabledIndex(-1, direction)
        );
        setOpen(true);
      } else {
        setActiveIndex((prev) => findEnabledIndex(prev, direction));
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (open && activeIndex >= 0 && options[activeIndex] && !options[activeIndex].disabled) {
        event.preventDefault();
        selectValue(options[activeIndex].value);
      }
    } else if (event.key === 'Home' && open) {
      event.preventDefault();
      setActiveIndex(options.findIndex((o) => !o.disabled));
    } else if (event.key === 'End' && open) {
      event.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    }
  };

  return (
    <div className="min-w-0">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-[11px] font-bold text-ink uppercase tracking-wide mb-1"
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
        <button
          ref={triggerRef}
          id={fieldId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          onClick={handleToggle}
          onKeyDown={handleKeyDown}
          className={`w-full min-w-0 max-w-full min-h-[40px] rounded-xl border bg-canvas text-left text-xs font-bold text-ink transition-colors flex items-center justify-between gap-2 focus:bg-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:opacity-50 disabled:cursor-not-allowed ${
            open ? 'bg-surface border-primary ring-2 ring-primary/15' : 'border-border hover:border-border-strong'
          } ${leftAdornment ? 'pl-9 pr-3' : 'px-3'} ${className}`}
        >
          <span className={`truncate ${selectedOption ? 'text-ink' : 'text-ink-subtle'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-ink-muted shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180 text-primary' : ''
            }`}
          />
        </button>
      </div>

      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel ?? label}
            style={{
              position: 'fixed',
              top: menuStyle.top,
              left: menuStyle.left,
              width: menuStyle.width,
              maxHeight: menuStyle.maxHeight,
            }}
            className="z-[70] overflow-y-auto overscroll-contain rounded-xl border border-border-strong bg-surface shadow-xl p-1"
          >
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-ink-muted">No options</div>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => {
                      if (!opt.disabled) setActiveIndex(idx);
                    }}
                    onClick={() => {
                      if (!opt.disabled) selectValue(opt.value);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-primary text-primary-foreground font-bold'
                        : isActive
                          ? 'bg-secondary text-ink font-medium'
                          : 'text-ink font-medium hover:bg-secondary'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function TextareaField({
  label,
  id,
  rows = 2,
  className = '',
  ...props
}: TextareaFieldProps) {
  return (
    <div className="min-w-0">
      {label && (
        <label
          htmlFor={id}
          className="block text-[11px] font-bold text-ink uppercase tracking-wide mb-1"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        className={`w-full min-w-0 max-w-full rounded-xl border border-border bg-canvas px-3 py-2 text-base sm:text-sm font-medium text-ink placeholder:text-ink-subtle focus:bg-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none ${className}`}
        {...props}
      />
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
