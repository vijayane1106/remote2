export type NumberBase = 'binary' | 'decimal' | 'octal' | 'hexadecimal';

export interface ConversionValues {
  binary: string;
  decimal: string;
  octal: string;
  hexadecimal: string;
}

export interface SavedConversion extends ConversionValues {
  id: string;
  sourceBase: NumberBase;
  savedAt: number;
}

export type ConversionErrorCode = 'EMPTY_INPUT' | 'INVALID_FORMAT';

export interface ConversionResult {
  ok: boolean;
  sourceBase?: NumberBase;
  values?: ConversionValues;
  errorCode?: ConversionErrorCode;
  errorBase?: NumberBase;
}

export const REQUIRED_PIN = '1759';

export const BASE_RADIX: Record<NumberBase, number> = {
  binary: 2,
  decimal: 10,
  octal: 8,
  hexadecimal: 16,
};

const BASE_PATTERNS: Record<NumberBase, RegExp> = {
  binary: /^-?[01]+$/,
  decimal: /^-?[0-9]+$/,
  octal: /^-?[0-7]+$/,
  hexadecimal: /^-?[0-9a-fA-F]+$/,
};

export const ALL_BASES: readonly NumberBase[] = [
  'binary',
  'decimal',
  'octal',
  'hexadecimal',
] as const;

export function normalizeBaseInput(raw: string): string {
  return raw.replace(/[\s_]+/g, '').trim();
}

export function isValidBaseInput(base: NumberBase, raw: string): boolean {
  const cleaned = normalizeBaseInput(raw);
  if (!cleaned) {
    return false;
  }
  return BASE_PATTERNS[base].test(cleaned);
}

export function parseBigIntFromBase(base: NumberBase, raw: string): bigint {
  const cleaned = normalizeBaseInput(raw);
  if (!isValidBaseInput(base, cleaned)) {
    throw new Error(`Invalid ${base} value: ${raw}`);
  }

  const isNegative = cleaned.startsWith('-');
  const digits = isNegative ? cleaned.slice(1) : cleaned;

  let value: bigint;
  switch (base) {
    case 'binary':
      value = BigInt('0b' + digits);
      break;
    case 'octal':
      value = BigInt('0o' + digits);
      break;
    case 'hexadecimal':
      value = BigInt('0x' + digits);
      break;
    case 'decimal':
      value = BigInt(digits);
      break;
  }

  return isNegative ? -value : value;
}

export function formatBigIntToBase(value: bigint, base: NumberBase): string {
  const radix = BASE_RADIX[base];
  const formatted = value.toString(radix);
  return base === 'hexadecimal' ? formatted.toUpperCase() : formatted;
}

export function convertFromBase(base: NumberBase, raw: string): ConversionResult {
  const cleaned = normalizeBaseInput(raw);
  if (!cleaned) {
    return {
      ok: false,
      errorCode: 'EMPTY_INPUT',
      errorBase: base,
    };
  }

  if (!isValidBaseInput(base, cleaned)) {
    return {
      ok: false,
      errorCode: 'INVALID_FORMAT',
      errorBase: base,
    };
  }

  const parsed = parseBigIntFromBase(base, cleaned);

  return {
    ok: true,
    sourceBase: base,
    values: {
      binary: formatBigIntToBase(parsed, 'binary'),
      decimal: formatBigIntToBase(parsed, 'decimal'),
      octal: formatBigIntToBase(parsed, 'octal'),
      hexadecimal: formatBigIntToBase(parsed, 'hexadecimal'),
    },
  };
}

export function detectSourceBase(
  values: ConversionValues,
  lastEditedBase: NumberBase | null,
): NumberBase | null {
  if (lastEditedBase && normalizeBaseInput(values[lastEditedBase]).length > 0) {
    return lastEditedBase;
  }

  const filledBases = ALL_BASES.filter(
    (base) => normalizeBaseInput(values[base]).length > 0,
  );

  if (filledBases.length === 0) {
    return null;
  }

  return filledBases[0];
}

export function convertValues(
  values: ConversionValues,
  lastEditedBase: NumberBase | null,
): ConversionResult {
  const sourceBase = detectSourceBase(values, lastEditedBase);
  if (!sourceBase) {
    return {
      ok: false,
      errorCode: 'EMPTY_INPUT',
    };
  }
  return convertFromBase(sourceBase, values[sourceBase]);
}

export function verifyPin(digits: readonly string[]): boolean {
  if (digits.length !== REQUIRED_PIN.length) {
    return false;
  }
  return digits.join('') === REQUIRED_PIN;
}

export function sanitizePinDigit(value: string): string {
  const match = value.match(/[0-9]/);
  return match ? match[0] : '';
}
