import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  EGYPTIAN_MOBILE_PREFIXES,
  EGYPTIAN_OPERATORS,
  PORTABILITY_WARNING,
  cleanEgyptianMobile,
  detectOperator,
  EGYPTIAN_LANDLINE_AREA_CODES,
  equalsEgyptianMobile,
  extractEgyptianMobiles,
  formatEgyptianMobile,
  getOperator,
  isValidEgyptianLandline,
  isValidEgyptianMobile,
  maskEgyptianMobile,
  normalizeDigits,
  normalizeEgyptianMobile,
  parseEgyptianLandline,
  parseEgyptianMobile,
  toE164,
  toNational,
  toWhatsAppLink,
  validateEgyptianLandline,
  validateEgyptianMobile,
} from '../dist/esm/index.js';

describe('extractEgyptianMobiles', () => {
  it('normalizes and deduplicates in first-seen order', () => {
    const text = 'First: ٠١٥١٢٣٤٥٦٧٨, then +20 (0)101-234-5678.\n' +
      'Again: 00201512345678, 01012345678. Last: 0020 121 234 5678.';
    assert.deepEqual(extractEgyptianMobiles(text), [
      '+201512345678',
      '+201012345678',
      '+201212345678',
    ]);
  });

  it('keeps separate numbers in a space-delimited list', () => {
    assert.deepEqual(extractEgyptianMobiles('01112345678 201012345678 1112345678'), [
      '+201112345678',
      '+201012345678',
    ]);
  });

  it('does not absorb a list index or ticket number into the mobile', () => {
    assert.deepEqual(extractEgyptianMobiles('1. 0101 234 56 78; ticket 20 01112345678'), [
      '+201012345678',
      '+201112345678',
    ]);
  });

  it('rejects longer digit runs, foreign numbers and unallocated prefixes', () => {
    for (const value of [
      '901012345678', '010123456789', '١٠١٠١٢٣٤٥٦٧٨', '+2010123456789',
      '+441012345678', '01312345678', '01412345678', '01612345678',
    ]) {
      assert.deepEqual(extractEgyptianMobiles(value), [], value);
    }
  });

  it('returns an empty array for invalid input or no matches', () => {
    for (const value of [undefined, null, 123, {}, '', 'no numbers', '01012\n345678']) {
      assert.deepEqual(extractEgyptianMobiles(value), []);
    }
  });
});

describe('parseEgyptianMobile', () => {
  it('parses a national number into every form', () => {
    assert.deepEqual(parseEgyptianMobile('01012345678'), {
      national: '01012345678',
      nationalFormatted: '0101 234 5678',
      e164: '+201012345678',
      internationalFormatted: '+20 101 234 5678',
      idd: '00201012345678',
      prefix: '010',
      subscriberNumber: '12345678',
      operator: { code: 'vodafone', name: 'Vodafone Egypt', prefix: '010' },
      portabilityWarning: PORTABILITY_WARNING,
    });
  });

  it('accepts +20, 0020, bare 20, trunk (0) and no-trunk forms', () => {
    for (const input of [
      '+201012345678',
      '+20 101 234 5678',
      '00201012345678',
      '0020 101-234-5678',
      '201012345678',
      '+20 (0)101 234 5678',
      '0020 (0)1012345678',
      '1012345678',
      ' 01012345678 ',
    ]) {
      assert.equal(parseEgyptianMobile(input)?.national, '01012345678', input);
    }
  });

  it('strips spaces, dashes, dots and parentheses', () => {
    assert.equal(normalizeEgyptianMobile('0101-234-5678'), '01012345678');
    assert.equal(normalizeEgyptianMobile('0101.234.5678'), '01012345678');
    assert.equal(normalizeEgyptianMobile('(0101) 234 5678'), '01012345678');
    assert.equal(normalizeEgyptianMobile('0101 234 5678'), '01012345678');
  });

  it('accepts Arabic-Indic and Eastern Arabic digits', () => {
    assert.equal(normalizeEgyptianMobile('٠١٠١٢٣٤٥٦٧٨'), '01012345678');
    assert.equal(normalizeEgyptianMobile('+٢٠ ١٠١ ٢٣٤ ٥٦٧٨'), '01012345678');
    assert.equal(normalizeEgyptianMobile('۰۱۰۱۲۳۴۵۶۷۸'), '01012345678');
    assert.equal(normalizeDigits('٠١٢'), '012');
  });

  it('returns null for invalid input', () => {
    for (const input of [
      '',
      '   ',
      '01312345678', // unallocated prefix
      '01412345678',
      '01612345678',
      '0101234567', // too short
      '010123456789', // too long
      '0212345678', // Cairo landline
      '+441234567890', // not Egypt
      '0101234567a',
      'call me',
      '+',
      null,
      undefined,
      1012345678,
      {},
      [],
    ]) {
      assert.equal(parseEgyptianMobile(input), null, String(input));
      assert.equal(isValidEgyptianMobile(input), false, String(input));
    }
  });
});

describe('operators', () => {
  it('maps every allocated prefix to its original operator', () => {
    assert.deepEqual(EGYPTIAN_MOBILE_PREFIXES, ['010', '011', '012', '015']);
    assert.equal(getOperator('01012345678')?.name, 'Vodafone Egypt');
    assert.equal(getOperator('01112345678')?.name, 'Etisalat Egypt');
    assert.equal(getOperator('01212345678')?.name, 'Orange Egypt');
    assert.equal(getOperator('01512345678')?.name, 'WE');
    assert.equal(getOperator('+201512345678')?.code, 'we');
    assert.equal(EGYPTIAN_OPERATORS['012'].code, 'orange');
  });

  it('always carries the portability warning', () => {
    const operator = detectOperator('01012345678');
    assert.match(operator.portabilityWarning, /portability/i);
    assert.match(parseEgyptianMobile('01012345678').portabilityWarning, /originally allocated/);
  });

  it('returns null for invalid numbers', () => {
    assert.equal(getOperator('01312345678'), null);
    assert.equal(getOperator(''), null);
  });
});

describe('validateEgyptianMobile reasons', () => {
  const reason = (input) => validateEgyptianMobile(input).reason;

  it('distinguishes failure reasons', () => {
    assert.equal(reason(null), 'not-a-string');
    assert.equal(reason(''), 'empty');
    assert.equal(reason('010-abc-5678'), 'invalid-characters');
    assert.equal(reason('+966501234567'), 'unsupported-country-code');
    assert.equal(reason('00441012345678'), 'unsupported-country-code');
    assert.equal(reason('0212345678'), 'not-a-mobile');
    assert.equal(reason('0331234567'), 'not-a-mobile');
    assert.equal(reason('0101234567'), 'invalid-length');
    assert.equal(reason('+20101234567'), 'invalid-length');
    assert.equal(reason('01312345678'), 'invalid-prefix');
    assert.equal(validateEgyptianMobile('01012345678').valid, true);
  });
});

describe('conversion and formatting', () => {
  it('converts between national and E.164', () => {
    assert.equal(toE164('0111 234 5678'), '+201112345678');
    assert.equal(toNational('+201112345678'), '01112345678');
    assert.equal(toNational('00201112345678'), '01112345678');
    assert.equal(toE164('invalid'), null);
    assert.equal(toNational(null), null);
  });

  it('formats in every style', () => {
    assert.equal(formatEgyptianMobile('01512345678'), '0151 234 5678');
    assert.equal(formatEgyptianMobile('01512345678', 'national-compact'), '01512345678');
    assert.equal(formatEgyptianMobile('01512345678', 'international'), '+20 151 234 5678');
    assert.equal(formatEgyptianMobile('01512345678', 'e164'), '+201512345678');
    assert.equal(formatEgyptianMobile('01512345678', 'idd'), '00201512345678');
    assert.equal(formatEgyptianMobile('nope'), null);
  });

  it('cleanEgyptianMobile is an alias of normalizeEgyptianMobile', () => {
    assert.equal(cleanEgyptianMobile, normalizeEgyptianMobile);
  });
});

describe('toWhatsAppLink', () => {
  it('uses international digits without a plus for every accepted spelling', () => {
    for (const input of [
      '01012345678', '+20 101-234-5678', '00201012345678',
      '201012345678', '٠١٠١ ٢٣٤ ٥٦٧٨', '0101-234-5678',
    ]) {
      assert.equal(toWhatsAppLink(input), 'https://wa.me/201012345678', input);
    }
  });

  it('encodes a non-empty message as one query value', () => {
    assert.equal(
      toWhatsAppLink('01112345678', 'أ & +?#%'),
      'https://wa.me/201112345678?text=%D8%A3%20%26%20%2B%3F%23%25',
    );
    assert.equal(toWhatsAppLink('01112345678', ''), 'https://wa.me/201112345678');
  });

  it('returns null for invalid numbers even with a message', () => {
    for (const input of [null, undefined, '', '0101', '01312345678', 'not a number']) {
      assert.equal(toWhatsAppLink(input, 'Hello'), null);
    }
  });
});

describe('maskEgyptianMobile', () => {
  it('masks with defaults and custom options', () => {
    assert.equal(maskEgyptianMobile('01012345678'), '0101****678');
    assert.equal(maskEgyptianMobile('+20 101 234 5678'), '0101****678');
    assert.equal(maskEgyptianMobile('01012345678', { style: 'e164' }), '+2010*****678');
    assert.equal(
      maskEgyptianMobile('01012345678', { visibleStart: 3, visibleEnd: 2, maskChar: '•' }),
      '010••••••78',
    );
    assert.equal(
      maskEgyptianMobile('01012345678', { visibleStart: 0, visibleEnd: 0 }),
      '***********',
    );
    assert.equal(
      maskEgyptianMobile('01012345678', { visibleStart: 4, visibleEnd: 0 }),
      '0101*******',
    );
  });

  it('returns null for invalid numbers', () => {
    assert.equal(maskEgyptianMobile('01312345678'), null);
    assert.equal(maskEgyptianMobile(null), null);
  });

  it('throws RangeError for programmer-error options', () => {
    assert.throws(() => maskEgyptianMobile('01012345678', { visibleStart: 8, visibleEnd: 3 }), RangeError);
    assert.throws(() => maskEgyptianMobile('01012345678', { visibleStart: -1 }), RangeError);
    assert.throws(() => maskEgyptianMobile('01012345678', { visibleEnd: 1.5 }), RangeError);
    assert.throws(() => maskEgyptianMobile('01012345678', { maskChar: '**' }), RangeError);
    assert.throws(() => maskEgyptianMobile('01012345678', { maskChar: '' }), RangeError);
  });
});

describe('equalsEgyptianMobile', () => {
  it('compares across written forms', () => {
    assert.equal(equalsEgyptianMobile('0101 234 5678', '+201012345678'), true);
    assert.equal(equalsEgyptianMobile('00201012345678', '1012345678'), true);
    assert.equal(equalsEgyptianMobile('01012345678', '01112345678'), false);
  });

  it('invalid values are never equal', () => {
    assert.equal(equalsEgyptianMobile('nope', 'nope'), false);
    assert.equal(equalsEgyptianMobile(null, null), false);
    assert.equal(equalsEgyptianMobile('01012345678', null), false);
  });
});

describe('Egyptian landlines (separate from mobile API)', () => {
  it('parses Cairo (02) with 8 subscriber digits', () => {
    assert.deepEqual(parseEgyptianLandline('02 1234 5678'), {
      national: '0212345678',
      nationalFormatted: '02 1234 5678',
      e164: '+20212345678',
      internationalFormatted: '+20 2 1234 5678',
      idd: '0020212345678',
      areaCode: '02',
      governorate: 'Cairo / Giza / Qalyubia',
      subscriberNumber: '12345678',
    });
  });

  it('parses Alexandria (03) with 7 subscriber digits', () => {
    assert.deepEqual(parseEgyptianLandline('+20 3 123 4567'), {
      national: '031234567',
      nationalFormatted: '03 123 4567',
      e164: '+2031234567',
      internationalFormatted: '+20 3 123 4567',
      idd: '002031234567',
      areaCode: '03',
      governorate: 'Alexandria',
      subscriberNumber: '1234567',
    });
  });

  it('parses regional governorates with 2-digit area codes and 7 subscriber digits', () => {
    const cases = [
      ['013 123 4567', '013', 'Qalyubia (Benha)', '+20131234567'],
      ['015 123 4567', '015', '10th of Ramadan City', '+20151234567'],
      ['050 123 4567', '050', 'Dakahlia (Mansoura)', '+20501234567'],
      ['064 123 4567', '064', 'Ismailia', '+20641234567'],
      ['088 123 4567', '088', 'Asyut', '+20881234567'],
      ['095 123 4567', '095', 'Luxor', '+20951234567'],
      ['097 123 4567', '097', 'Aswan', '+20971234567'],
    ];
    for (const [input, areaCode, governorate, e164] of cases) {
      const parsed = parseEgyptianLandline(input);
      assert.ok(parsed, input);
      assert.equal(parsed.areaCode, areaCode, input);
      assert.equal(parsed.governorate, governorate, input);
      assert.equal(parsed.e164, e164, input);
      assert.equal(isValidEgyptianLandline(input), true, input);
    }
  });

  it('accepts +20, 0020, trunk (0), separators and Arabic-Indic digits', () => {
    for (const input of [
      '+20212345678',
      '+20 (0)2 1234-5678',
      '0020212345678',
      '٠٢ ١٢٣٤ ٥٦٧٨',
    ]) {
      assert.equal(parseEgyptianLandline(input)?.national, '0212345678', input);
    }
  });

  it('keeps mobile and landline APIs strictly separate', () => {
    assert.equal(isValidEgyptianLandline('01012345678'), false);
    assert.equal(validateEgyptianLandline('01012345678').reason, 'not-a-landline');
    assert.equal(validateEgyptianLandline('01512345678').reason, 'not-a-landline');
    assert.equal(isValidEgyptianMobile('0212345678'), false);
    assert.equal(validateEgyptianMobile('0212345678').reason, 'not-a-mobile');
    assert.equal(isValidEgyptianLandline('0151234567'), true); // 10th of Ramadan landline
    assert.ok(EGYPTIAN_LANDLINE_AREA_CODES['02']);
  });

  it('rejects invalid inputs with clear reasons', () => {
    assert.equal(validateEgyptianLandline(null).reason, 'not-a-string');
    assert.equal(validateEgyptianLandline('').reason, 'empty');
    assert.equal(validateEgyptianLandline('02-abc-5678').reason, 'invalid-characters');
    assert.equal(validateEgyptianLandline('+442012345678').reason, 'unsupported-country-code');
    assert.equal(validateEgyptianLandline('0991234567').reason, 'unknown-area-code');
    assert.equal(validateEgyptianLandline('021234567').reason, 'invalid-length'); // Cairo needs 8
    assert.equal(validateEgyptianLandline('0312345678').reason, 'invalid-length'); // Alex needs 7
    assert.equal(validateEgyptianLandline('088123456').reason, 'invalid-length'); // Asyut needs 7
    assert.equal(parseEgyptianLandline('0991234567'), null);
  });
});
