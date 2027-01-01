# eg-phone-js

[English README](README.md) · العربية

مكتبة لتنظيف أرقام المحمول المصرية والتحقق منها وتنسيقها وتحويلها وإخفاء جزء منها، من دون تبعيات وقت التشغيل. تتضمن تعريفات TypeScript وتعمل مع ESM وCommonJS.

## التثبيت

```bash
npm install @mohmad-dev/eg-phone-js
```

## البدء السريع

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

يمكنك أيضًا استخدام CommonJS:

```js
const { toE164 } = require('@mohmad-dev/eg-phone-js');
toE164('0101 234 5678'); // '+201012345678'
```

### استخراج الأرقام من النص

تعيد الدالة `extractEgyptianMobiles` أرقامًا فريدة بصيغة E.164 حسب ترتيب ظهورها لأول مرة. إذا لم يكن المدخل نصًا أو لم يتضمن رقمًا صالحًا، تعيد مصفوفة فارغة. يفصل السطر الجديد بين الأرقام المحتملة.

```js
import { extractEgyptianMobiles } from '@mohmad-dev/eg-phone-js';

const text = 'Call ٠١٥١٢٣٤٥٦٧٨ or +20 101 234 5678. Backup: 00201512345678.';
console.log(extractEgyptianMobiles(text));
// ['+201512345678', '+201012345678']
```

### روابط محادثات واتساب

مرّر الرسالة كنص عادي. تعيد الدالة رابطًا دون فتح محادثة أو إرسال رسالة.

```js
import { toWhatsAppLink } from '@mohmad-dev/eg-phone-js';

console.log(toWhatsAppLink('٠١٠١ ٢٣٤ ٥٦٧٨'));
// https://wa.me/201012345678
console.log(toWhatsAppLink('+20 101-234-5678', 'Size & price?'));
// https://wa.me/201012345678?text=Size%20%26%20price%3F
console.log(toWhatsAppLink('0101')); // null
```

## صيغ الإدخال المقبولة

يمكن استخدام المسافات والشرطات والنقاط والأقواس، وكذلك الأرقام العربية الهندية والفارسية والأرقام كاملة العرض.

| الصيغة | المثال |
| --- | --- |
| محلية | `01012345678` |
| E.164 | `+201012345678` |
| اتصال دولي بالبادئة `00` | `00201012345678` |
| مفتاح الدولة دون علامة الجمع | `201012345678` |
| الصفر المحلي بين قوسين | `+20 (0)101 234 5678` |
| دون الصفر المحلي | `1012345678` |
| أرقام عربية هندية | `٠١٠١٢٣٤٥٦٧٨` |

تُرفض أرقام الهواتف الأرضية والبادئات غير المخصصة ومفاتيح الدول الأخرى والحروف والأطوال غير الصحيحة. تعيد دوال الرقم الواحد `null` أو `false` عند إدخال رقم غير صالح. وقد تطرح `maskEgyptianMobile` استثناءً إذا كانت خيارات الدالة غير صالحة.

## تحديد المشغّل وقابلية نقل الرقم

في مصر، يستطيع المشترك تغيير شركة المحمول مع الاحتفاظ برقمه. لذلك تشير البادئة إلى الشركة التي خُصص لها الرقم أصلًا. لمعرفة المشغّل الحالي، يلزم الرجوع إلى خدمة استعلام عن نقل الأرقام أو HLR.

تتضمن نتيجة `parseEgyptianMobile` و`getOperator` حقل `portabilityWarning`. استخدم البادئة كمعلومة مساعدة للعرض والتحليلات، وتجنّب الاعتماد عليها وحدها في الفوترة أو التوجيه أو تحديد ما إذا كان الاتصال داخل الشبكة نفسها.

| البادئة | المشغّل الذي خُصص له الرقم أصلًا |
| --- | --- |
| `010` | Vodafone Egypt |
| `011` | Etisalat Egypt (e& Egypt) |
| `012` | Orange Egypt |
| `015` | WE (Telecom Egypt) |

## واجهة البرمجة

| الدالة | القيمة المعادة |
| --- | --- |
| `parseEgyptianMobile(input)` | `ParsedEgyptianMobile \| null` — جميع الصيغ وبيانات المشغّل |
| `validateEgyptianMobile(input)` | `{ valid: true, value } \| { valid: false, reason, message }` |
| `isValidEgyptianMobile(input)` | `boolean` |
| `normalizeEgyptianMobile(input)` / `cleanEgyptianMobile(input)` | الصيغة المحلية الموحّدة `01xxxxxxxxx \| null` |
| `extractEgyptianMobiles(text)` | أرقام فريدة بصيغة E.164 حسب ترتيب الظهور (`string[]`) |
| `toE164(input)` | `+20xxxxxxxxxx \| null` |
| `toWhatsAppLink(input, text?)` | رابط محادثة واتساب `\| null` |
| `toNational(input)` | `01xxxxxxxxx \| null` |
| `formatEgyptianMobile(input, style?)` | `national` · `national-compact` · `international` · `e164` · `idd` |
| `getOperator(input)` / `detectOperator(input)` | `{ code, name, prefix, portabilityWarning } \| null` |
| `maskEgyptianMobile(input, options?)` | رقم مخفي جزئيًا `\| null` |
| `equalsEgyptianMobile(a, b)` | `boolean` — الرقمان متطابقان مهما اختلفت صيغة الكتابة |
| `normalizeDigits(input)` | تحويل الأرقام العربية الهندية والفارسية وكاملة العرض إلى أرقام ASCII |

الثوابت المتاحة: `EGYPTIAN_OPERATORS` و`EGYPTIAN_MOBILE_PREFIXES` و`EGYPT_COUNTRY_CODE` و`PORTABILITY_WARNING`.
