import { useEffect, useState } from 'react';

/**
 * A phone number with +91 already there: nobody types or picks a country
 * code, only the 10-digit number. A number typed or pasted in full
 * ("+91 98765 43210", "919876543210", "09876543210") is understood as well.
 *
 * The value given back is the whole number with its code ("+919876543210"),
 * or "" when no number was typed, so WhatsApp links and sends always carry the
 * country code.
 */

export const COUNTRY_CODES = ['+91', '+971', '+966', '+974', '+968', '+965', '+973', '+977', '+880', '+94', '+65', '+60', '+44', '+1', '+61'] as const;
export const DEFAULT_CODE = '+91';

/** Split a stored or typed number into its country code and the number itself. */
export function splitPhone(value: string | undefined, fallback: string = DEFAULT_CODE): { code: string; number: string } {
  const text = (value ?? '').trim();
  if (!text) return { code: fallback, number: '' };
  if (text.startsWith('+')) {
    const digits = text.slice(1).replace(/\D/g, '');
    // The longest code that fits wins (+971 before +9…).
    const code = [...COUNTRY_CODES].sort((a, b) => b.length - a.length).find((c) => digits.startsWith(c.slice(1)));
    if (code) return { code, number: digits.slice(code.length - 1) };
    return { code: fallback, number: digits };
  }
  return { code: fallback, number: localDigits(text, fallback) };
}

/** The number part as typed, without a repeated country code or a leading 0. */
function localDigits(text: string, code: string): string {
  let digits = text.replace(/\D/g, '');
  const cc = code.slice(1);
  if (digits.length > 10 && digits.startsWith(cc) && digits.length - cc.length >= 7) digits = digits.slice(cc.length);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

/** The whole number with its code, or "" for no number. */
export const joinPhone = (code: string, number: string): string => {
  const digits = number.replace(/\D/g, '');
  return digits ? `${code}${digits}` : '';
};

export function PhoneInput({
  value,
  onChange,
  onBlur,
  testId,
  autoComplete = 'off',
  codeLabel = 'Country code',
}: {
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
  testId?: string;
  autoComplete?: string;
  codeLabel?: string;
}) {
  // India only for now: "+91" is shown, never asked; only the 10-digit number is typed.
  const code = DEFAULT_CODE;
  const [number, setNumber] = useState(splitPhone(value).number);
  // A value set from outside (another sheet, a reset) shows here too.
  useEffect(() => {
    const next = splitPhone(value, code);
    if (joinPhone(code, next.number) !== joinPhone(code, number)) setNumber(next.number);
    // Only when the value from outside changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const typed = (text: string) => {
    // A whole number typed or pasted ("+91 98765 43210", "09876543210") keeps just its ten digits.
    const digits = (text.trim().startsWith('+') ? splitPhone(text, code).number : localDigits(text, code)).slice(0, 10);
    setNumber(digits);
    onChange(joinPhone(code, digits));
  };

  return (
    <span className="phonein">
      <span className="phonein__code" aria-label={codeLabel} data-testid={testId ? `${testId}-code` : undefined}>
        {code}
      </span>
      <input
        className="phonein__number"
        value={number}
        onChange={(e) => typed(e.target.value)}
        onBlur={onBlur}
        type="tel"
        inputMode="numeric"
        maxLength={14}
        autoComplete={autoComplete}
        placeholder="98765 43210"
        data-testid={testId}
      />
    </span>
  );
}
