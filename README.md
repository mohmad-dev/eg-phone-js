# eg-phone-js

[العربية](README.ar.md)

[![npm version](https://img.shields.io/npm/v/%40mohmad-dev%2Feg-phone-js)](https://www.npmjs.com/package/@mohmad-dev/eg-phone-js) [![npm downloads](https://img.shields.io/npm/dm/%40mohmad-dev%2Feg-phone-js)](https://www.npmjs.com/package/@mohmad-dev/eg-phone-js) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Clean, validate, format, convert, identify the operator of, and mask
**Egyptian mobile numbers** — with **zero runtime dependencies**.

- Prefixes `010` (Vodafone Egypt), `011` (Etisalat Egypt), `012` (Orange Egypt), `015` (WE)
- Accepts `+20`, `0020`, bare `20`, trunk `(0)`, spaces / dashes / dots / parentheses
- Accepts Arabic-Indic digits (`٠١٠١٢٣٤٥٦٧٨`)
- Converts between national (`01012345678`) and E.164 (`+201012345678`)
- Operator detection from prefix — with an explicit **portability warning**
- Masking for logs, receipts and UI (`0101****678`)
- TypeScript types included; ESM + CommonJS; Node.js ≥ 18 and browsers

## Install

```bash
npm install @mohmad-dev/eg-phone-js
```

## Quick start

```ts
import {
  parseEgyptianMobile,
  isValidEgyptianMobile,
  normalizeEgyptianMobile,
  toE164,
  toNational,
  formatEgyptianMobile,
  getOperator,
  maskEgyptianMobile,
} from '@mohmad-dev/eg-phone-js';

parseEgyptianMobile('+20 101-234-5678');
// {
//   national: '01012345678',
//   nationalFormatted: '0101 234 5678',
//   e164: '+201012345678',
//   internationalFormatted: '+20 101 234 5678',
//   idd: '00201012345678',
//   prefix: '010',
//   subscriberNumber: '12345678',
//   operator: { code: 'vodafone', name: 'Vodafone Egypt', prefix: '010' },
//   portabilityWarning: 'Prefix identifies the operator the number was originally allocated to. …'
// }

isValidEgyptianMobile('0151 234 5678');        // true
isValidEgyptianMobile('01312345678');          // false — 013 is not allocated
isValidEgyptianMobile('0212345678');           // false — Cairo landline

normalizeEgyptianMobile('+20 (0)101-234-5678'); // '01012345678'
toE164('0111 234 5678');                        // '+201112345678'
toNational('00201212345678');                   // '01212345678'

formatEgyptianMobile('01512345678');                  // '0151 234 5678'
formatEgyptianMobile('01512345678', 'international'); // '+20 151 234 5678'
formatEgyptianMobile('01512345678', 'e164');          // '+201512345678'
formatEgyptianMobile('01512345678', 'idd');           // '00201512345678'

getOperator('01212345678');
// { code: 'orange', name: 'Orange Egypt', prefix: '012', portabilityWarning: '…' }

maskEgyptianMobile('01012345678');                          // '0101****678'
maskEgyptianMobile('01012345678', { style: 'e164' });       // '+2010*****678'
maskEgyptianMobile('01012345678', { visibleStart: 3, visibleEnd: 2, maskChar: '•' });
// '010••••••78'
```

CommonJS works too:

```js
const { toE164 } = require('@mohmad-dev/eg-phone-js');
toE164('0101 234 5678'); // '+201012345678'
```

### Extract numbers from text

`extractEgyptianMobiles(text: unknown): string[]` returns unique E.164 strings
in order of first appearance. Different spellings of the same mobile count once.
Non-string input or text without a valid mobile returns `[]`.

```js
import { extractEgyptianMobiles } from '@mohmad-dev/eg-phone-js';

const text = 'Call ٠١٥١٢٣٤٥٦٧٨ or +20 101 234 5678. Backup: 00201512345678.';
console.log(extractEgyptianMobiles(text));
// ['+201512345678', '+201012345678']
```

The extractor skips invalid prefixes and numbers embedded in longer digit runs.
A line break separates candidates.

### WhatsApp chat links

Pass the message as plain text. The helper returns a URL without opening
a chat or sending a message.

```js
import { toWhatsAppLink } from '@mohmad-dev/eg-phone-js';

console.log(toWhatsAppLink('٠١٠١ ٢٣٤ ٥٦٧٨'));
// https://wa.me/201012345678
console.log(toWhatsAppLink('+20 101-234-5678', 'Size & price?'));
// https://wa.me/201012345678?text=Size%20%26%20price%3F
console.log(toWhatsAppLink('0101')); // null
```

## Accepted input forms

Separators (spaces, dashes, dots, parentheses) and Arabic-Indic /
Eastern Arabic / full-width digits are allowed anywhere.

| Form | Example |
| --- | --- |
| National | `01012345678` |
| E.164 | `+201012345678` |
| IDD | `00201012345678` |
| Bare country code | `201012345678` |
| Trunk in parentheses | `+20 (0)101 234 5678` |
| No trunk zero | `1012345678` |
| Arabic-Indic digits | `٠١٠١٢٣٤٥٦٧٨` |

Landlines (e.g. `02…`), unallocated prefixes (`013`, `014`, `016`, …),
foreign country codes, letters, and wrong lengths are rejected.
Single-number functions return `null` / `false` for invalid input instead of
throwing — except `maskEgyptianMobile`, which throws `RangeError` for
invalid *options* (a programmer error, not user input).

## ⚠️ Operator detection and number portability

Egypt has **mobile number portability (MNP)**: subscribers can move to a
different operator while keeping their number. So the prefix tells you
only the operator the number was **originally allocated to** — not
necessarily the operator serving it today.

That is why `parseEgyptianMobile` and `getOperator` always include a
`portabilityWarning`. Use prefix detection for display hints and
analytics, never alone for billing, routing, or "on-net" decisions.
For the current operator you need an HLR/portability lookup service.

| Prefix | Originally allocated to |
| --- | --- |
| `010` | Vodafone Egypt |
| `011` | Etisalat Egypt (e& Egypt) |
| `012` | Orange Egypt |
| `015` | WE (Telecom Egypt) |

## API

| Function | Returns |
| --- | --- |
| `parseEgyptianMobile(input)` | `ParsedEgyptianMobile \| null` — all forms + operator |
| `validateEgyptianMobile(input)` | `{ valid: true, value } \| { valid: false, reason, message }` |
| `isValidEgyptianMobile(input)` | `boolean` |
| `normalizeEgyptianMobile(input)` / `cleanEgyptianMobile(input)` | canonical national `01xxxxxxxxx \| null` |
| `extractEgyptianMobiles(text)` | Unique E.164 strings in first-seen order (`string[]`) |
| `toE164(input)` | `+20xxxxxxxxxx \| null` |
| `toWhatsAppLink(input, text?)` | WhatsApp chat URL `\| null` |
| `toNational(input)` | `01xxxxxxxxx \| null` |
| `formatEgyptianMobile(input, style?)` | `national` · `national-compact` · `international` · `e164` · `idd` |
| `getOperator(input)` / `detectOperator(input)` | `{ code, name, prefix, portabilityWarning } \| null` |
| `maskEgyptianMobile(input, options?)` | masked string `\| null` |
| `equalsEgyptianMobile(a, b)` | `boolean` — same number in any written form |
| `normalizeDigits(input)` | Arabic-Indic/Eastern/full-width digits → ASCII |

Constants: `EGYPTIAN_OPERATORS`, `EGYPTIAN_MOBILE_PREFIXES`,
`EGYPT_COUNTRY_CODE`, `PORTABILITY_WARNING`.

### Validation reasons

`validateEgyptianMobile` is handy for form errors — `reason` is one of
`not-a-string`, `empty`, `invalid-characters`,
`unsupported-country-code`, `not-a-mobile`, `invalid-length`,
`invalid-prefix`:

```ts
validateEgyptianMobile('0212345678');
// { valid: false, reason: 'not-a-mobile',
//   message: 'This looks like an Egyptian landline, not a mobile number.' }
```

### Storing numbers

Store the normalized national form (or E.164) so the same subscriber
never appears twice under different spellings:

```ts
const stored = normalizeEgyptianMobile(userInput); // '01012345678' | null
equalsEgyptianMobile('0101 234 5678', '+201012345678'); // true
```

## Landline numbers (separate API)

Egyptian geographic landlines are validated separately from mobiles so the two
APIs never mix silently:

- `parseEgyptianLandline(input)` → `ParsedEgyptianLandline | null`
- `validateEgyptianLandline(input)` → `{ valid: true, value } | { valid: false, reason, message }`
- `isValidEgyptianLandline(input)` → `boolean`
- `EGYPTIAN_LANDLINE_AREA_CODES` → area code map with governorate and subscriber length

```ts
import {
  parseEgyptianLandline,
  isValidEgyptianLandline,
} from '@mohmad-dev/eg-phone-js';

parseEgyptianLandline('02 1234 5678');
// { national: '0212345678', e164: '+20212345678', areaCode: '02', governorate: 'Cairo / Giza / Qalyubia', ... }

isValidEgyptianLandline('03 123 4567');   // true  (Alexandria: 7 subscriber digits)
isValidEgyptianLandline('088 123 4567');  // true  (Asyut: 7 subscriber digits)
isValidEgyptianLandline('01012345678');   // false (mobile, not landline)
```

Area code data follows the [ITU-T E.164 National Numbering Plan for Egypt](https://www.itu.int/) and [Wikipedia: Telephone numbers in Egypt](https://en.wikipedia.org/wiki/Telephone_numbers_in_Egypt).

## Development

```bash
npm install
npm test        # builds ESM + CJS with tsc, runs node:test suite
npm run typecheck
```

No runtime dependencies; the only dev dependency is TypeScript.

## Real-world integration: OTP signup (Node / Next.js API route)

```ts
import { toE164, isValidEgyptianMobile } from "@mohmad-dev/eg-phone-js";

export async function POST(req: Request) {
  const { mobile } = await req.json();
  if (!isValidEgyptianMobile(mobile)) {
    return Response.json({ error: "invalid_mobile" }, { status: 422 });
  }
  const e164 = toE164(mobile); // "+201012345678" — store/send OTP to this
  // await smsProvider.send(e164, code);
  return Response.json({ ok: true });
}
```

Accepts Arabic-Indic digits and `+20`/`0020` forms, so users can type the
number the way they normally write it.

## Related packages

Part of a small stack of zero-dependency libraries for Arabic/Egyptian apps:

- [`@mohmad-dev/egypt-id-js`](https://www.npmjs.com/package/@mohmad-dev/egypt-id-js) — Egyptian national ID parsing and validation
- [`@mohmad-dev/eg-phone-js`](https://www.npmjs.com/package/@mohmad-dev/eg-phone-js) — Egyptian mobile validation, formatting and operator detection
- [`@mohmad-dev/arabic-money-js`](https://www.npmjs.com/package/@mohmad-dev/arabic-money-js) — Arabic money formatting/parsing with exact minor units
- [`@mohmad-dev/arabic-slug-js`](https://www.npmjs.com/package/@mohmad-dev/arabic-slug-js) — Arabic text to URL-safe slugs
- [`@mohmad-dev/arabic-amount-words-js`](https://www.npmjs.com/package/@mohmad-dev/arabic-amount-words-js) — Arabic number words and tafqeet (تفقيط) for invoices/cheques
- [`@mohmad-dev/arabic-kit`](https://www.npmjs.com/package/@mohmad-dev/arabic-kit) — one install for the whole stack (subpath imports)
- [`@mohmad-dev/arabic-helpers-js`](https://www.npmjs.com/package/@mohmad-dev/arabic-helpers-js) — Arabic dates, digits, text and phone helpers

## License

[MIT](LICENSE) © Mohamed Ahmed Marai Omar
