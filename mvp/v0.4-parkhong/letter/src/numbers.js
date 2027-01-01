// 글에 적힌 숫자를 견주는 도구. AI가 숫자를 바꾸거나 지어냈는지 본다.

// 띄어쓰기와 문장부호를 뺀 글. 사진에서 옮긴 글과 따온 문장을 견줄 때 쓴다.
export const plain = (text) => text.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();

// 다른 나라 숫자(크메르, 네팔, 태국)를 0~9로 바꾼다.
const ZEROS = [0x17e0, 0x0966, 0x0e50, 0x1810];
const latin = (text) => text.normalize('NFKC').replace(/\p{Nd}/gu, (c) => {
  const code = c.codePointAt(0), zero = ZEROS.find((z) => code >= z && code < z + 10);
  return zero ? String(code - zero) : c;
});

const UNITS = { 억: 1e8, 만: 1e4, 천: 1e3, 백: 1e2 };
const clean = (digits) => String(Number(digits.replace(/[.,\s\u00a0\u202f]/g, '')));

// 글에 나오는 수. "20만 원", "200,000원", "200.000"은 모두 200000. "3만 5천"은 35000.
export function numbersIn(text) {
  const found = new Set();
  const rest = latin(text).replace(/(?:\d[\d,]*(?:\.\d+)?\s*[억만천백]+\s*)+(?:\d[\d,]*(?=\s*원))?/g, (match) => {
    let total = 0;
    for (const [, n, units] of match.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*([억만천백]*)/g)) {
      total += [...units].reduce((value, unit) => value * UNITS[unit], Number(n.replaceAll(',', '')));
    }
    found.add(String(Math.round(total)));
    return ' ';
  });
  for (const [n] of rest.matchAll(/\d{1,3}(?:[.,\s\u00a0\u202f]\d{3})+(?!\d)|\d+/g)) found.add(clean(n));
  return found;
}

// 글에 이 수들이 모두 있는지 볼 때 쓰는 것. 날짜와 전화번호는 조각으로도 맞춰 본다.
export function knownNumbers(text) {
  const known = numbersIn(text);
  for (const [n] of latin(text).matchAll(/\d+/g)) known.add(clean(n));
  return known;
}

const MONTHS = new Map();
// 그 언어로 쓴 달 이름들. "1월"이 "January"나 "января"로 바뀌면 숫자가 사라지므로 이름으로 찾는다.
function monthNames(lang, month) {
  const key = `${lang} ${month}`;
  if (!MONTHS.has(key)) {
    const day = new Date(Date.UTC(2027, month - 1, 15)), names = [];
    for (const style of ['long', 'short']) for (const extra of [{}, { day: 'numeric' }]) {
      const parts = new Intl.DateTimeFormat(lang, { month: style, ...extra, timeZone: 'UTC' }).formatToParts(day);
      names.push(parts.find((p) => p.type === 'month').value.replace('.', '').toLowerCase());
    }
    MONTHS.set(key, [...new Set(names)].filter((name) => name.length > 1 && !/^\d+$/.test(name)));
  }
  return MONTHS.get(key);
}

// "2027년 1월 18일", "2027. 1. 18.", "1월 18일"
export const DATE = /(?<![\d.])(?:(\d{4})\s*[년.]\s*)?(?<!\d)(1[0-2]|0?[1-9])(?:\s*월(?:\s*(\d{1,2})\s*일)?|(?<=\d{4}\s*\.\s*\d{1,2})\s*\.\s*(\d{1,2})(?!\d))/g;
const hasWord = (text, word) => new RegExp(`(?<![\\p{L}])${word}`, 'u').test(text);

// 한국어 글(from)의 숫자가 번역(to)에 모두 있고, 번역에 없던 숫자가 생기지 않았는지.
export function sameNumbers(from, to, lang) {
  const before = numbersIn(from), after = knownNumbers(to), low = to.toLowerCase();
  const months = new Set([...latin(from).matchAll(DATE)].map(([, , m]) => String(Number(m))));
  // 달은 특히 엄격하게 본다. 숫자나 그 달의 이름이 있어야 하고, 글에 없던 달의 이름이 나오면 안 된다.
  for (const m of months) if (!after.has(m) && !monthNames(lang, Number(m)).some((name) => hasWord(low, name))) return false;
  if (months.size) for (let m = 1; m <= 12; m += 1) {
    if (!months.has(String(m)) && monthNames(lang, m).some((name) => name.length > 3 && hasWord(low, name) && ![...months].some((n) => monthNames(lang, Number(n)).some((mine) => mine.includes(name))))) return false;
  }
  for (const n of before) {
    if (after.has(n) || months.has(n)) continue;
    if (Number(n) <= 10) continue; // "1부"를 "a copy"로, "2가지"를 "two"로 옮기는 것은 괜찮다
    return false;
  }
  const known = knownNumbers(from);
  // "오후 4시"를 "16:00"으로 옮긴 것은 같은 시각이다.
  for (const [, hour] of latin(from).matchAll(/오후\s*(\d{1,2})\s*[시:]/g)) known.add(String((Number(hour) % 12) + 12));
  for (const n of before) known.add(n);
  return [...numbersIn(to)].every((n) => known.has(n) || Number(n) <= 10);
}
