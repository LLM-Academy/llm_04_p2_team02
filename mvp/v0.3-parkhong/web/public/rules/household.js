// 부모님과 따로 사는지, 가족 수와 월 소득. 가구 소득을 보는 지원에만 쓴다. (app/lib/domain/household.dart를 옮김)
// 기준 중위소득은 해마다 바뀌므로 자료(guide.json의 median 칸)에 연도별로 둔다.
import { APART, UNKNOWN, checksIn } from './more.js';
import { comma } from './util.js';

export const PEOPLE_OPTIONS = [['1', '나 혼자'], ['2', '2명'], ['3', '3명'], ['4', '4명'], ['5', '5명'], ['6', '6명 이상']];

// 아이돌봄서비스는 중위소득 250%까지 이용료를 지원한다.
const CARE_ID = 'b8', CARE_PERCENT = 250;

// 물어볼 것이 있는지. percents는 이 사람에게 남은 지원들이 보는 비율.
export function householdNeed(result) {
  const ids = new Set(result.supports.map((x) => x.id));
  const mine = result.catalog.youth.filter((s) => ids.has(`a${s.id}`));
  const percents = new Set(mine.filter((s) => s.med != null).map((s) => s.med));
  if (ids.has(CARE_ID)) percents.add(CARE_PERCENT);
  return {
    apart: !result.answers.has('parent') && mine.some((s) => checksIn(s).some((c) => c.q === APART)),
    percents: [...percents].sort((a, b) => a - b),
  };
}

// 부모님과 따로 사는지. 부모님을 모신다고 골랐으면 그때 고른 답을 쓴다.
export function apartOf(a) {
  if (a.has('parent')) return { yes: 'no', no: 'yes' }[a.pick.parentSame] ?? null;
  return a.pick.apart ?? null;
}

// 그해의 기준 중위소득(1인부터). 아직 없으면 가장 최근 것.
export function medianFor(catalog, today) {
  const years = Object.keys(catalog.median).map(Number).filter((year) => year <= today.getFullYear());
  return years.length ? catalog.median[Math.max(...years)] : [];
}

// 1만 원 아래는 버린 기준 금액.
const limitOf = (median, people, percent) =>
  Math.floor(Math.floor((median[Math.min(people, median.length) - 1] * percent) / 100) / 10000) * 10000;

const manText = (won) => `${comma(Math.floor(won / 10000))}만 원`;

// 월 소득을 고르는 칸: [값, 글]. 남은 지원들이 보는 비율에서 나눈다. 값은 "1280000:1530000"처럼 적는다.
export function incomeBands(median, people, percents) {
  if (!median.length || !percents.length) return [];
  const cuts = [...new Set(percents.map((p) => limitOf(median, people, p)))].sort((a, b) => a - b);
  const last = cuts.at(-1);
  return [
    ...cuts.map((cut, i) => [`${i === 0 ? '' : cuts[i - 1]}:${cut}`, `${manText(cut)} 이하`]),
    [`${last}:`, `${manText(last)} 넘음`],
    [UNKNOWN, '모름'],
  ];
}

// 고른 칸을 내 조건에 적는 글. 예: 월 384만 원 이하
export function incomeText(band) {
  if (band == null || band === UNKNOWN) return null;
  const [from, to] = band.split(':');
  return to === '' ? `월 ${manText(Number(from))} 넘음` : `월 ${manText(Number(to))} 이하`;
}

// 가구 소득이 중위소득의 몇 % 안인지. 모르면 null.
export function incomeWithin(a, median, percent) {
  const { people: size, monthly: band } = a.pick;
  if (!size || band == null || band === UNKNOWN || !median.length) return null;
  const people = Number(size), [from, to] = band.split(':');
  const limit = limitOf(median, people, percent);
  if (to !== '' && Number(to) <= limit) return true;
  // 6명 이상은 가족이 더 많으면 기준도 올라가므로 넘는다고 하지 않는다.
  if (from !== '' && Number(from) >= limit && people < 6) return false;
  return null;
}
