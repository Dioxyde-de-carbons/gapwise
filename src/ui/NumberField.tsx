import { useEffect, useState } from 'preact/hooks';

function toText(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '';
  return String(Number(v.toPrecision(12)));
}

export function parseNumber(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.').replace(/^\+/, '');
  if (t === '') return null;
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

interface Props {
  id?: string;
  label: string;
  value: number | null;
  onCommit: (v: number | null) => void;
  allowEmpty?: boolean;
  min?: number;
  placeholder?: string;
  class?: string;
  visibleLabel?: boolean;
  suffix?: string;
}

/** A text box for numbers that lets people type freely ("0.", "-", "1,5") and commits only valid values. */
export function NumberField({ id, label, value, onCommit, allowEmpty = false, min, placeholder, class: cls, visibleLabel = false, suffix }: Props) {
  const [text, setText] = useState(toText(value));
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(toText(value));
      setInvalid(false);
    }
  }, [value, focused]);

  const check = (t: string): number | null | undefined => {
    const n = parseNumber(t);
    if (n === undefined) return undefined;
    if (n === null) return allowEmpty ? null : undefined;
    if (min !== undefined && n < min) return undefined;
    return n;
  };

  const input = (
    <input
      id={id}
      class={`num ${cls ?? ''}`}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellcheck={false}
      aria-label={visibleLabel ? undefined : label}
      aria-invalid={invalid || undefined}
      placeholder={placeholder}
      value={text}
      onFocus={() => setFocused(true)}
      onInput={(e) => {
        const t = (e.target as HTMLInputElement).value;
        setText(t);
        const n = check(t);
        setInvalid(n === undefined);
        if (n !== undefined && n !== value) onCommit(n);
      }}
      onBlur={() => {
        setFocused(false);
        setText(toText(value));
        setInvalid(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setText(toText(value));
          setInvalid(false);
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
  if (!visibleLabel) return input;
  return (
    <label class="field">
      <span class="field-label">{label}</span>
      <span class="field-input">
        {input}
        {suffix && <span class="suffix">{suffix}</span>}
      </span>
    </label>
  );
}
