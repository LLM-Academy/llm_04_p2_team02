// 자료에 적힌 글을 화면에 보여줄 말로 바꾼다. (app/lib/ui/common.dart, domain/phones.dart와 상세 화면의 글을 옮김)
import { daysBetween, monthDay } from './util.js';

// "2026-11-13부터"를 "2026년 11월 13일부터"로. 뒤에 이어지는 "~04-30"도 함께 바꾼다.
export function plainDates(text) {
  const day = /(?<![\d-])(20\d{2})-(\d{2})-(\d{2})(?![\d-]|\.\d)/g;
  if (text.search(day) < 0) return text;
  return text
    .replace(day, (_, year, month, date) => `${year}년 ${Number(month)}월 ${Number(date)}일`)
    .replace(/(?<![\d-])(\d{2})-(\d{2})(?![\d-])/g, (_, month, date) => `${Number(month)}월 ${Number(date)}일`);
}

// 자료의 글을 화면에 적을 때 늘 거친다. "150만 원"의 "원", "3개월 안"의 "안"이 다음 줄로 떨어지지 않게 붙이고,
// 긴 이름은 괄호 앞에서 줄을 바꿀 수 있게 한다.
export function words(text) {
  return plainDates(text)
    .replace(/[\d백천만억] (?=원)|[가-힣] (?=\d+건)|월 (?=\d{1,2}일)|(?:개월|시간|[일주년]) (?=[안전뒤](?![가-힣]))/g, (m) => `${m.trimEnd()}\u00a0`)
    .replace(/([가-힣])\(/g, '$1\u200b(');
}

// 신청 시기와 방법. 곧 끝나는데 자료에 그 날이 없으면 붙여 적는다.
export function whenText(x, today) {
  if (!x.endsSoon(today)) return plainDates(x.when);
  const day = monthDay(x.endsOn);
  if (x.when.includes(day)) return plainDates(x.when);
  if (!x.hours) return plainDates(`${x.when}. ${day}까지`);
  return plainDates(`${x.when}. ${daysBetween(today, x.endsOn) === 0 ? '오늘이' : `${day}이`} 올해 마지막`);
}

// 지난 신청이 열린 날
export const openedText = (last) => `${last.getFullYear()}년에는 ${monthDay(last)}에 열렸어요. 새 공고가 나왔는지 확인해 보세요.`;

const FULL_NUMBER = /(?:(동구|서구|남구|북구|광산구) )?(?<![\d-])(0\d{1,2}-\d{3,4}(?:-\d{4})?|1\d{3}-\d{4})(?![\d-])/g;
const SHORT_NUMBER = /(?<![\d,.-])1\d{2,3}(?![\d,.-]|개|원|명)/g;

// 글에 적힌 전화번호. gu는 "북구"처럼 구마다 번호가 다를 때의 구 이름.
// 노인복지 안내는 "시기 · 방법 · 문의" 차례라서, 129 같은 짧은 번호는 마지막 칸에서만 찾는다(contactLast).
export function phonesIn(text, { contactLast = false } = {}) {
  const found = [...text.matchAll(FULL_NUMBER)].map(([, gu, number]) => ({ gu: gu ?? '', number }));
  if (contactLast && text.includes(' · ')) {
    found.push(...[...text.split(' · ').at(-1).matchAll(SHORT_NUMBER)].map(([number]) => ({ gu: '', number })));
  }
  return found.filter((p, i) => found.findIndex((q) => q.number === p.number) === i);
}

// 지원 한 건의 신청 안내와 확인할 것에 적힌 번호들
export function phonesOf(x) {
  const all = [...phonesIn(x.when, { contactLast: x.field === 'senior' }), ...x.ask.flatMap((text) => phonesIn(text))];
  return all.filter((p, i) => all.findIndex((q) => q.number === p.number) === i);
}
