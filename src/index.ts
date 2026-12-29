/**
 * eg-phone-js — clean, validate, format and mask Egyptian mobile numbers.
 *
 * Zero runtime dependencies. Works in Node.js (>= 18) and browsers,
 * as ESM or CommonJS, with full TypeScript types.
 *
 * An Egyptian mobile number in national format is 11 digits:
 * `01` + one of `0 | 1 | 2 | 5` + 8 digits, e.g. `01012345678`.
 * In E.164 format the trunk `0` is dropped and the country code
 * `+20` is prepended: `+201012345678`.
 *
 * @example
 * ```ts
 * import { parseEgyptianMobile, toE164, maskEgyptianMobile } from '@mohmad-dev/eg-phone-js';
 *
 * parseEgyptianMobile('+20 101-234-5678');
 * // {
 * //   national: '01012345678',
 * //   e164: '+201012345678',
 * //   prefix: '010',
 * //   operator: { code: 'vodafone', name: 'Vodafone Egypt', prefix: '010' },
 * //   ...
 * // }
 *
 * toE164('0101 234 5678');        // '+201012345678'
 * maskEgyptianMobile('01012345678'); // '0101****678'
 * ```
 */

/** Mobile prefixes currently allocated in Egypt. */
export type EgyptianMobilePrefix = '010' | '011' | '012' | '015';

/** Short machine-readable code of an Egyptian mobile operator. */
export type EgyptianOperatorCode = 'vodafone' | 'etisalat' | 'orange' | 'we';

/** An Egyptian mobile operator, as identified by number prefix. */
export interface EgyptianOperator {
  /** Short machine-readable code, e.g. `'vodafone'`. */
  readonly code: EgyptianOperatorCode;
  /** Display name, e.g. `'Vodafone Egypt'`. */
  readonly name: string;
  /** The national prefix allocated to this operator, e.g. `'010'`. */
  readonly prefix: EgyptianMobilePrefix;
}

/**
 * Warning that applies to every prefix-based operator lookup.
 *
 * Egypt has mobile number portability (MNP): subscribers can move to a
 * different operator while keeping their number. The prefix therefore
 * identifies only the operator the number was *originally allocated to*,
 * not necessarily the operator serving it today. Never use the prefix
 * alone for billing, routing or "on-net" decisions.
 */
export const PORTABILITY_WARNING =
  'Prefix identifies the operator the number was originally allocated to. ' +
  'Because of mobile number portability in Egypt, the subscriber may have ' +
  'moved to a different operator while keeping the number.';

/**
 * Operators by national prefix.
 *
 * - `010` — Vodafone Egypt
 * - `011` — Etisalat Egypt (e& Egypt)
 * - `012` — Orange Egypt
 * - `015` — WE (Telecom Egypt)
 *
 * Remember {@link PORTABILITY_WARNING}: this is the *original* operator.
 */
export const EGYPTIAN_OPERATORS: Readonly<
  Record<EgyptianMobilePrefix, EgyptianOperator>
> = Object.freeze({
  '010': Object.freeze({ code: 'vodafone', name: 'Vodafone Egypt', prefix: '010' }),
  '011': Object.freeze({ code: 'etisalat', name: 'Etisalat Egypt', prefix: '011' }),
  '012': Object.freeze({ code: 'orange', name: 'Orange Egypt', prefix: '012' }),
  '015': Object.freeze({ code: 'we', name: 'WE', prefix: '015' }),
});

/** All valid Egyptian mobile prefixes. */
export const EGYPTIAN_MOBILE_PREFIXES: readonly EgyptianMobilePrefix[] =
  Object.freeze(['010', '011', '012', '015']);

/** Egypt's country calling code, without the leading `+`. */
export const EGYPT_COUNTRY_CODE = '20';

/** A successfully parsed Egyptian mobile number. */
export interface ParsedEgyptianMobile {
  /** National format, 11 digits: `'01012345678'`. */
  readonly national: string;
  /** National format grouped for display: `'0101 234 5678'`. */
  readonly nationalFormatted: string;
  /** E.164 format: `'+201012345678'`. */
  readonly e164: string;
  /** International format grouped for display: `'+20 101 234 5678'`. */
  readonly internationalFormatted: string;
  /** International direct-dialling format: `'00201012345678'`. */
  readonly idd: string;
  /** National prefix: `'010' | '011' | '012' | '015'`. */
  readonly prefix: EgyptianMobilePrefix;
  /** The 8 digits after the prefix, e.g. `'12345678'` for `01012345678`. */
  readonly subscriberNumber: string;
  /**
   * Operator the prefix was originally allocated to.
   * See {@link PORTABILITY_WARNING} — the number may have been ported.
   */
  readonly operator: EgyptianOperator;
  /** Always {@link PORTABILITY_WARNING}; kept on the result so it is hard to miss. */
  readonly portabilityWarning: string;
}

/** Why a value is not a valid Egyptian mobile number. */
export type EgyptianMobileInvalidReason =
  /** Input was not a string. */
  | 'not-a-string'
  /** Input was empty or only whitespace/separators. */
  | 'empty'
  /** Input contained letters or other unsupported characters. */
  | 'invalid-characters'
  /** Input carried a country code other than Egypt's `+20` / `0020`. */
  | 'unsupported-country-code'
  /** Input looks like an Egyptian landline (e.g. Cairo `02…`), not a mobile. */
  | 'not-a-mobile'
  /** Digit count does not match any accepted form. */
  | 'invalid-length'
  /** Prefix is not one of `010`, `011`, `012`, `015`. */
  | 'invalid-prefix';

/** Result of {@link validateEgyptianMobile}. */
export type EgyptianMobileValidation =
  | { readonly valid: true; readonly value: ParsedEgyptianMobile }
  | {
      readonly valid: false;
      readonly reason: EgyptianMobileInvalidReason;
      readonly message: string;
    };

/** Display styles accepted by {@link formatEgyptianMobile}. */
export type EgyptianMobileFormat =
  /** `'0101 234 5678'` */
  | 'national'
  /** `'01012345678'` */
  | 'national-compact'
  /** `'+20 101 234 5678'` */
  | 'international'
  /** `'+201012345678'` (E.164) */
  | 'e164'
  /** `'00201012345678'` */
  | 'idd';

/** Options for {@link maskEgyptianMobile}. */
export interface MaskOptions {
  /** Digits kept visible at the start of the national number. Default `4`. */
  readonly visibleStart?: number;
  /** Digits kept visible at the end of the national number. Default `3`. */
  readonly visibleEnd?: number;
  /** Single character used for masking. Default `'*'`. */
  readonly maskChar?: string;
  /**
   * Which form to mask. `'national'` (default) masks `01012345678`;
   * `'e164'` masks the digits of `+201012345678` and keeps the `+`.
   */
  readonly style?: 'national' | 'e164';
}

const NATIONAL_PATTERN = /^01[0125]\d{8}$/;
// Spaces (incl. NBSP and other Unicode spaces), dashes, dots and parentheses
// are treated as visual separators and removed before parsing.
const SEPARATOR_PATTERN = /[\s\-().]/g;

/**
 * Convert Arabic-Indic (`٠١٢٣…`), Eastern Arabic (`۰۱۲۳…`) and full-width
 * (`０１２３…`) digits to ASCII digits. Other characters are left untouched.
 *
 * @example
 * ```ts
 * normalizeDigits('٠١٠١٢٣٤٥٦٧٨'); // '01012345678'
 * ```
 */
export function normalizeDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const zero =
      code >= 0xff10 ? 0xff10 : code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - zero);
  });
}

function invalid(
  reason: EgyptianMobileInvalidReason,
  message: string,
): EgyptianMobileValidation {
  return { valid: false, reason, message };
}

/**
 * Validate a value as an Egyptian mobile number, with a machine-readable
 * reason when it is not one. Useful for form validation messages.
 *
 * Accepted input forms (separators — spaces, dashes, dots, parentheses —
 * and Arabic-Indic digits are allowed anywhere):
 *
 * | Form | Example |
 * | --- | --- |
 * | National | `01012345678` |
 * | E.164 | `+201012345678` |
 * | IDD | `00201012345678` |
 * | Bare country code | `201012345678` |
 * | Trunk in parentheses | `+20 (0)101 234 5678` |
 * | No trunk zero | `1012345678` |
 *
 * @example
 * ```ts
 * validateEgyptianMobile('0101 234 5678').valid; // true
 * validateEgyptianMobile('0212345678');
 * // { valid: false, reason: 'not-a-mobile', message: '…' }
 * ```
 */
export function validateEgyptianMobile(
  input: unknown,
): EgyptianMobileValidation {
  if (typeof input !== 'string') {
    return invalid('not-a-string', 'Phone number must be a string.');
  }

  const cleaned = normalizeDigits(input).trim().replace(SEPARATOR_PATTERN, '');
  if (cleaned === '' || cleaned === '+') {
    return invalid('empty', 'Phone number is empty.');
  }
  if (!/^\+?\d+$/.test(cleaned)) {
    return invalid(
      'invalid-characters',
      'Phone number may only contain digits, an optional leading +, and separators (spaces, dashes, dots, parentheses).',
    );
  }

  const hasPlus = cleaned.startsWith('+');
  const digits = hasPlus ? cleaned.slice(1) : cleaned;

  // Reduce every accepted form to a candidate national number.
  let candidate: string;
  if (hasPlus || digits.startsWith('00')) {
    const rest = hasPlus ? digits : digits.slice(2);
    if (!rest.startsWith(EGYPT_COUNTRY_CODE)) {
      return invalid(
        'unsupported-country-code',
        'Only Egyptian numbers (+20 / 0020) are supported.',
      );
    }
    const subscriber = rest.slice(EGYPT_COUNTRY_CODE.length);
    // Tolerate the trunk 0 written after the country code: +20 (0)101…
    candidate = '0' + (subscriber.startsWith('0') ? subscriber.slice(1) : subscriber);
  } else if (digits.length === 12 && digits.startsWith(EGYPT_COUNTRY_CODE)) {
    candidate = '0' + digits.slice(EGYPT_COUNTRY_CODE.length);
  } else if (digits.length === 10 && digits.startsWith('1')) {
    candidate = '0' + digits;
  } else {
    candidate = digits;
  }

  if (candidate.startsWith('0') && candidate.length > 1 && candidate[1] !== '1') {
    return invalid(
      'not-a-mobile',
      'This looks like an Egyptian landline, not a mobile number.',
    );
  }
  if (candidate.length !== 11) {
    return invalid(
      'invalid-length',
      `Egyptian mobile numbers are 11 digits in national format (01xxxxxxxxx); got ${candidate.length} digits.`,
    );
  }
  if (!NATIONAL_PATTERN.test(candidate)) {
    return invalid(
      'invalid-prefix',
      `Egyptian mobile numbers start with ${EGYPTIAN_MOBILE_PREFIXES.join(', ')}.`,
    );
  }

  const prefix = candidate.slice(0, 3) as EgyptianMobilePrefix;
  const operator = EGYPTIAN_OPERATORS[prefix];
  const e164 = `+${EGYPT_COUNTRY_CODE}${candidate.slice(1)}`;

  return {
    valid: true,
    value: {
      national: candidate,
      nationalFormatted: `${candidate.slice(0, 4)} ${candidate.slice(4, 7)} ${candidate.slice(7)}`,
      e164,
      internationalFormatted: `+${EGYPT_COUNTRY_CODE} ${candidate.slice(1, 4)} ${candidate.slice(4, 7)} ${candidate.slice(7)}`,
      idd: `00${EGYPT_COUNTRY_CODE}${candidate.slice(1)}`,
      prefix,
      subscriberNumber: candidate.slice(3),
      operator,
      portabilityWarning: PORTABILITY_WARNING,
    },
  };
}

/**
 * Parse an Egyptian mobile number into all its useful forms,
 * or return `null` when the input is not a valid one.
 *
 * @example
 * ```ts
 * parseEgyptianMobile('0020 111-234-5678')?.operator.name; // 'Etisalat Egypt'
 * parseEgyptianMobile('01312345678'); // null — 013 is not allocated
 * ```
 */
export function parseEgyptianMobile(
  input: unknown,
): ParsedEgyptianMobile | null {
  const result = validateEgyptianMobile(input);
  return result.valid ? result.value : null;
}

/**
 * Whether the value is a valid Egyptian mobile number in any accepted form.
 *
 * @example
 * ```ts
 * isValidEgyptianMobile('+20 151 234 5678'); // true
 * isValidEgyptianMobile('0151234567');       // false — too short
 * ```
 */
export function isValidEgyptianMobile(input: unknown): boolean {
  return validateEgyptianMobile(input).valid;
}

/**
 * Clean an Egyptian mobile number down to its canonical national form
 * (`01xxxxxxxxx`), or return `null` when invalid. Ideal before storing
 * a number in a database so duplicates compare equal.
 *
 * @example
 * ```ts
 * normalizeEgyptianMobile('+20 (0)101-234-5678'); // '01012345678'
 * normalizeEgyptianMobile('not a number');        // null
 * ```
 */
export function normalizeEgyptianMobile(input: unknown): string | null {
  return parseEgyptianMobile(input)?.national ?? null;
}

/** Alias of {@link normalizeEgyptianMobile}. */
export const cleanEgyptianMobile = normalizeEgyptianMobile;

/**
 * Convert to E.164 (`+201012345678`), or return `null` when invalid.
 * This is the form SMS/WhatsApp providers such as Twilio expect.
 */
export function toE164(input: unknown): string | null {
  return parseEgyptianMobile(input)?.e164 ?? null;
}

/**
 * Find unique Egyptian mobiles in free text, in first-seen E.164 order.
 * Non-string input and text with no matches return an empty array.
 *
 * @example
 * ```ts
 * extractEgyptianMobiles('Call 01012345678 or +20 101 234 5678');
 * // ['+201012345678']
 * ```
 */
export function extractEgyptianMobiles(text: unknown): string[] {
  if (typeof text !== 'string') return [];

  // Keep the carrier digits together so a list marker like "1." cannot start a number.
  // Allow visual separators within a line, but never start or end inside a digit run.
  const candidates =
    /(?<![+\p{Nd}])(?:(?:\+20|0020)[\p{Zs}\t().-]*)?(?:0[\p{Zs}\t().-]*|20)?1\d(?:[\p{Zs}\t().-]*\d){8}(?!\p{Nd})/gu;
  const numbers = new Set<string>();
  for (const [candidate] of normalizeDigits(text).matchAll(candidates)) {
    const number = toE164(candidate);
    if (number !== null) numbers.add(number);
  }
  return [...numbers];
}

/**
 * Build a WhatsApp chat link for an Egyptian mobile number.
 * Returns `null` for invalid numbers. Pass plain text, not a pre-encoded message.
 *
 * @example
 * toWhatsAppLink('0101 234 5678', 'Hello there');
 * // 'https://wa.me/201012345678?text=Hello%20there'
 */
export function toWhatsAppLink(input: unknown, text?: string): string | null {
  const number = toE164(input);
  if (number === null) return null;
  const link = `https://wa.me/${number.slice(1)}`;
  return text ? `${link}?text=${encodeURIComponent(text)}` : link;
}

/**
 * Convert to national format (`01012345678`), or return `null` when invalid.
 */
export function toNational(input: unknown): string | null {
  return parseEgyptianMobile(input)?.national ?? null;
}

/**
 * Format a valid Egyptian mobile number for display,
 * or return `null` when the input is invalid.
 *
 * @example
 * ```ts
 * formatEgyptianMobile('01012345678');                  // '0101 234 5678'
 * formatEgyptianMobile('01012345678', 'international'); // '+20 101 234 5678'
 * formatEgyptianMobile('01012345678', 'e164');          // '+201012345678'
 * ```
 */
export function formatEgyptianMobile(
  input: unknown,
  style: EgyptianMobileFormat = 'national',
): string | null {
  const parsed = parseEgyptianMobile(input);
  if (!parsed) return null;
  switch (style) {
    case 'national':
      return parsed.nationalFormatted;
    case 'national-compact':
      return parsed.national;
    case 'international':
      return parsed.internationalFormatted;
    case 'e164':
      return parsed.e164;
    case 'idd':
      return parsed.idd;
  }
}

/**
 * Detect the operator a number's prefix was originally allocated to.
 *
 * ⚠️ Egypt has mobile number portability — see {@link PORTABILITY_WARNING}.
 * The result includes that warning; do not treat the prefix as proof of
 * the subscriber's current operator.
 *
 * @example
 * ```ts
 * getOperator('01212345678');
 * // { code: 'orange', name: 'Orange Egypt', prefix: '012',
 * //   portabilityWarning: 'Prefix identifies the operator…' }
 * ```
 */
export function getOperator(
  input: unknown,
): (EgyptianOperator & { readonly portabilityWarning: string }) | null {
  const parsed = parseEgyptianMobile(input);
  if (!parsed) return null;
  return { ...parsed.operator, portabilityWarning: PORTABILITY_WARNING };
}

/** Alias of {@link getOperator}. */
export const detectOperator = getOperator;

/**
 * Mask a number for display in logs, receipts and UI, keeping only a few
 * digits visible. Returns `null` when the input is not a valid number.
 *
 * @example
 * ```ts
 * maskEgyptianMobile('01012345678');                        // '0101****678'
 * maskEgyptianMobile('+201012345678', { style: 'e164' });   // '+2010*****678'
 * maskEgyptianMobile('01012345678', { visibleStart: 3, visibleEnd: 2, maskChar: '•' });
 * // '010••••••78'
 * ```
 *
 * @throws {RangeError} when `visibleStart + visibleEnd` would leave nothing
 * masked, when either count is negative/not an integer, or when `maskChar`
 * is not a single character. These are programmer errors, not user input.
 */
export function maskEgyptianMobile(
  input: unknown,
  options: MaskOptions = {},
): string | null {
  const parsed = parseEgyptianMobile(input);
  if (!parsed) return null;

  const { visibleStart = 4, visibleEnd = 3, maskChar = '*', style = 'national' } =
    options;
  const digits = style === 'e164' ? parsed.e164.slice(1) : parsed.national;

  if (
    !Number.isInteger(visibleStart) ||
    !Number.isInteger(visibleEnd) ||
    visibleStart < 0 ||
    visibleEnd < 0 ||
    visibleStart + visibleEnd >= digits.length
  ) {
    throw new RangeError(
      `visibleStart + visibleEnd must be between 0 and ${digits.length - 1} so at least one digit is masked.`,
    );
  }
  if ([...maskChar].length !== 1) {
    throw new RangeError('maskChar must be a single character.');
  }

  const maskedLength = digits.length - visibleStart - visibleEnd;
  const masked =
    digits.slice(0, visibleStart) +
    maskChar.repeat(maskedLength) +
    (visibleEnd === 0 ? '' : digits.slice(-visibleEnd));
  return style === 'e164' ? `+${masked}` : masked;
}

/**
 * Whether two values represent the same Egyptian mobile number,
 * regardless of the form each was written in. Invalid values are
 * never equal — not even to themselves.
 *
 * @example
 * ```ts
 * equalsEgyptianMobile('0101 234 5678', '+201012345678'); // true
 * equalsEgyptianMobile('01012345678', '01112345678');     // false
 * ```
 */
export function equalsEgyptianMobile(a: unknown, b: unknown): boolean {
  const left = normalizeEgyptianMobile(a);
  const right = normalizeEgyptianMobile(b);
  return left !== null && left === right;
}

// ---------------------------------------------------------------------------
// Egyptian landline API (kept strictly separate from the mobile API)
// Sources:
// - Wikipedia: "Telephone numbers in Egypt"
//   https://en.wikipedia.org/wiki/Telephone_numbers_in_Egypt
// - ITU-T E.164 National Numbering Plan for Egypt
// ---------------------------------------------------------------------------

/** Metadata for an Egyptian geographic landline area code. */
export interface EgyptianLandlineAreaInfo {
  /** Domestic area code including trunk `0`, e.g. `'02'`, `'03'`, `'088'`. */
  readonly areaCode: string;
  /** Governorate or primary city served by the area code. */
  readonly governorate: string;
  /** Expected length of the local subscriber number after the area code. */
  readonly subscriberLength: 7 | 8;
}

/**
 * Known Egyptian geographic landline area codes mapped by domestic code (with trunk `0`).
 *
 * - `'02'` (Cairo, Giza, Qalyubia): 8 subscriber digits (10 national digits total).
 * - `'03'` (Alexandria): 7 subscriber digits (9 national digits total).
 * - All other listed governorates: 7 subscriber digits (10 national digits total).
 */
export const EGYPTIAN_LANDLINE_AREA_CODES: Readonly<
  Record<string, EgyptianLandlineAreaInfo>
> = Object.freeze({
  '02': Object.freeze({ areaCode: '02', governorate: 'Cairo / Giza / Qalyubia', subscriberLength: 8 }),
  '03': Object.freeze({ areaCode: '03', governorate: 'Alexandria', subscriberLength: 7 }),
  '013': Object.freeze({ areaCode: '013', governorate: 'Qalyubia (Benha)', subscriberLength: 7 }),
  '015': Object.freeze({ areaCode: '015', governorate: '10th of Ramadan City', subscriberLength: 7 }),
  '040': Object.freeze({ areaCode: '040', governorate: 'Gharbia (Tanta)', subscriberLength: 7 }),
  '045': Object.freeze({ areaCode: '045', governorate: 'Beheira (Damanhur)', subscriberLength: 7 }),
  '046': Object.freeze({ areaCode: '046', governorate: 'Matruh (Marsa Matruh)', subscriberLength: 7 }),
  '047': Object.freeze({ areaCode: '047', governorate: 'Kafr El Sheikh', subscriberLength: 7 }),
  '048': Object.freeze({ areaCode: '048', governorate: 'Monufia (Shibin El Kom)', subscriberLength: 7 }),
  '050': Object.freeze({ areaCode: '050', governorate: 'Dakahlia (Mansoura)', subscriberLength: 7 }),
  '055': Object.freeze({ areaCode: '055', governorate: 'Sharqia (Zagazig)', subscriberLength: 7 }),
  '057': Object.freeze({ areaCode: '057', governorate: 'Damietta', subscriberLength: 7 }),
  '062': Object.freeze({ areaCode: '062', governorate: 'Suez', subscriberLength: 7 }),
  '064': Object.freeze({ areaCode: '064', governorate: 'Ismailia', subscriberLength: 7 }),
  '065': Object.freeze({ areaCode: '065', governorate: 'Red Sea (Hurghada)', subscriberLength: 7 }),
  '066': Object.freeze({ areaCode: '066', governorate: 'Port Said', subscriberLength: 7 }),
  '068': Object.freeze({ areaCode: '068', governorate: 'North Sinai (Arish)', subscriberLength: 7 }),
  '069': Object.freeze({ areaCode: '069', governorate: 'South Sinai (El Tor / Sharm El Sheikh)', subscriberLength: 7 }),
  '082': Object.freeze({ areaCode: '082', governorate: 'Beni Suef', subscriberLength: 7 }),
  '084': Object.freeze({ areaCode: '084', governorate: 'Faiyum', subscriberLength: 7 }),
  '086': Object.freeze({ areaCode: '086', governorate: 'Minya', subscriberLength: 7 }),
  '088': Object.freeze({ areaCode: '088', governorate: 'Asyut', subscriberLength: 7 }),
  '092': Object.freeze({ areaCode: '092', governorate: 'New Valley', subscriberLength: 7 }),
  '093': Object.freeze({ areaCode: '093', governorate: 'Sohag', subscriberLength: 7 }),
  '095': Object.freeze({ areaCode: '095', governorate: 'Luxor', subscriberLength: 7 }),
  '096': Object.freeze({ areaCode: '096', governorate: 'Qena', subscriberLength: 7 }),
  '097': Object.freeze({ areaCode: '097', governorate: 'Aswan', subscriberLength: 7 }),
});

/** A successfully parsed Egyptian landline number. */
export interface ParsedEgyptianLandline {
  /** Compact national format including trunk `0`: e.g. `'0212345678'`, `'031234567'`. */
  readonly national: string;
  /** National format grouped for display: e.g. `'02 1234 5678'`, `'03 123 4567'`, `'088 123 4567'`. */
  readonly nationalFormatted: string;
  /** E.164 format: e.g. `'+20212345678'`, `'+2031234567'`, `'+20881234567'`. */
  readonly e164: string;
  /** International format grouped for display: e.g. `'+20 2 1234 5678'`. */
  readonly internationalFormatted: string;
  /** International direct-dialling format: e.g. `'0020212345678'`. */
  readonly idd: string;
  /** Domestic area code including trunk `0`, e.g. `'02'`, `'03'`, `'088'`. */
  readonly areaCode: string;
  /** Governorate or primary city served by the area code. */
  readonly governorate: string;
  /** Local subscriber digits after the area code. */
  readonly subscriberNumber: string;
}

/** Why a value is not a valid Egyptian landline number. */
export type EgyptianLandlineInvalidReason =
  | 'not-a-string'
  | 'empty'
  | 'invalid-characters'
  | 'unsupported-country-code'
  | 'not-a-landline'
  | 'unknown-area-code'
  | 'invalid-length';

/** Result of {@link validateEgyptianLandline}. */
export type EgyptianLandlineValidation =
  | { readonly valid: true; readonly value: ParsedEgyptianLandline }
  | {
      readonly valid: false;
      readonly reason: EgyptianLandlineInvalidReason;
      readonly message: string;
    };

function invalidLandline(
  reason: EgyptianLandlineInvalidReason,
  message: string,
): EgyptianLandlineValidation {
  return { valid: false, reason, message };
}

function formatLandlineSubscriber(subscriber: string): string {
  return subscriber.length === 8
    ? `${subscriber.slice(0, 4)} ${subscriber.slice(4)}`
    : `${subscriber.slice(0, 3)} ${subscriber.slice(3)}`;
}

/**
 * Validate a value as an Egyptian geographic landline number, strictly separate
 * from the mobile API. Mobile numbers (e.g. `01012345678`) are rejected with
 * `reason: 'not-a-landline'`.
 *
 * Accepted input forms (separators and Arabic-Indic digits are allowed):
 * - National: `02 1234 5678`, `03 123 4567`, `088 123 4567`
 * - E.164: `+20212345678`, `+2031234567`, `+20881234567`
 * - IDD: `0020212345678`
 * - Trunk in parentheses: `+20 (0)2 1234 5678`
 */
export function validateEgyptianLandline(
  input: unknown,
): EgyptianLandlineValidation {
  if (typeof input !== 'string') {
    return invalidLandline('not-a-string', 'Phone number must be a string.');
  }

  const cleaned = normalizeDigits(input).trim().replace(SEPARATOR_PATTERN, '');
  if (cleaned === '' || cleaned === '+') {
    return invalidLandline('empty', 'Phone number is empty.');
  }
  if (!/^\+?\d+$/.test(cleaned)) {
    return invalidLandline(
      'invalid-characters',
      'Phone number may only contain digits, an optional leading +, and separators (spaces, dashes, dots, parentheses).',
    );
  }

  const hasPlus = cleaned.startsWith('+');
  const digits = hasPlus ? cleaned.slice(1) : cleaned;

  let candidate: string;
  if (hasPlus || digits.startsWith('00')) {
    const rest = hasPlus ? digits : digits.slice(2);
    if (!rest.startsWith(EGYPT_COUNTRY_CODE)) {
      return invalidLandline(
        'unsupported-country-code',
        'Only Egyptian numbers (+20 / 0020) are supported.',
      );
    }
    const local = rest.slice(EGYPT_COUNTRY_CODE.length);
    candidate = '0' + (local.startsWith('0') ? local.slice(1) : local);
  } else if (
    (digits.length === 10 || digits.length === 11) &&
    digits.startsWith(EGYPT_COUNTRY_CODE)
  ) {
    candidate = '0' + digits.slice(EGYPT_COUNTRY_CODE.length);
  } else if (digits.startsWith('0')) {
    candidate = digits;
  } else {
    candidate = '0' + digits;
  }

  // Reject Egyptian mobile numbers explicitly so APIs never mix silently.
  if (NATIONAL_PATTERN.test(candidate)) {
    return invalidLandline(
      'not-a-landline',
      'This is an Egyptian mobile number, not a landline.',
    );
  }

  // Match 1-digit area codes (`02`, `03`) first, then 2-digit codes (`0XX`).
  const area =
    EGYPTIAN_LANDLINE_AREA_CODES[candidate.slice(0, 2)] ??
    EGYPTIAN_LANDLINE_AREA_CODES[candidate.slice(0, 3)];

  if (!area) {
    return invalidLandline(
      'unknown-area-code',
      'Unrecognized Egyptian landline area code.',
    );
  }

  const subscriberNumber = candidate.slice(area.areaCode.length);
  if (subscriberNumber.length !== area.subscriberLength) {
    return invalidLandline(
      'invalid-length',
      `Egyptian landlines in ${area.governorate} (${area.areaCode}) have ${area.subscriberLength} subscriber digits; got ${subscriberNumber.length}.`,
    );
  }

  const nationalNoTrunk = candidate.slice(1);
  const subscriberFormatted = formatLandlineSubscriber(subscriberNumber);
  const areaNoTrunk = area.areaCode.slice(1);

  return {
    valid: true,
    value: {
      national: candidate,
      nationalFormatted: `${area.areaCode} ${subscriberFormatted}`,
      e164: `+${EGYPT_COUNTRY_CODE}${nationalNoTrunk}`,
      internationalFormatted: `+${EGYPT_COUNTRY_CODE} ${areaNoTrunk} ${subscriberFormatted}`,
      idd: `00${EGYPT_COUNTRY_CODE}${nationalNoTrunk}`,
      areaCode: area.areaCode,
      governorate: area.governorate,
      subscriberNumber,
    },
  };
}

/**
 * Parse an Egyptian geographic landline number, or return `null` when invalid.
 * Strictly separate from {@link parseEgyptianMobile}.
 *
 * @example
 * ```ts
 * parseEgyptianLandline('02 1234 5678')?.governorate; // 'Cairo / Giza / Qalyubia'
 * parseEgyptianLandline('01012345678');              // null — mobile, not landline
 * ```
 */
export function parseEgyptianLandline(
  input: unknown,
): ParsedEgyptianLandline | null {
  const result = validateEgyptianLandline(input);
  return result.valid ? result.value : null;
}

/**
 * Whether the value is a valid Egyptian geographic landline number.
 * Strictly separate from {@link isValidEgyptianMobile}.
 */
export function isValidEgyptianLandline(input: unknown): boolean {
  return validateEgyptianLandline(input).valid;
}
