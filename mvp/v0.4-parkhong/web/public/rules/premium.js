// 건강보험료로 가구 소득이 기준 중위소득 150% 안인지 어림한다. 참고용이며 판정이 아니다. (2027-01-01 확인)
// 지금 앱에서 보험료로 소득을 보는 것을 확인한 지원은 산모·신생아 건강관리(b14)뿐이라 그곳에만 보여준다.
// 아이돌봄은 2027년부터 소득과 재산을 함께 보고, 청년 지원의 가구 범위는 미확인이라 쓰지 않는다.
// 적은 금액과 가입 종류는 Answers.more에 두어 저장하거나 보내지 않는다.
import { comma, won } from './util.js';

export const PREMIUM_TYPES = [['work', '직장가입자'], ['local', '지역가입자'], ['mix', '가족 중 둘 다 있어요'], ['dep', '가족 밑으로 되어 있어요 (피부양자)']];

// 판정기준표: 가구원 수(1인부터)마다 [소득 기준, 직장, 지역, 혼합]. 본인부담금이고 장기요양보험료는 뺀 금액.
// 7인부터는 앱이 "6명 이상"으로 물어 쓰지 않는다.
const TABLES = {
  2026: {
    from: ['송파구 보건소 2026년 기준표', 'https://www.songpa.go.kr/ehealth/contents.do?key=4569'],
    rows: [[3847000, 138780, 68641, null], [6299000, 229357, 164508, 232890], [8039000, 290169, 240352, 296127], [9743000, 360410, 322443, 374300], [11336000, 410439, 378691, 432308], [12834000, 490306, 473662, 535512]],
  },
  // 1인 줄은 울산 북구 보건소의 같은 표에서 확인. 그 표는 연도를 2025년으로 적었지만 2인부터의 값이 아래와 같다.
  2027: {
    from: ['구로구 보건소 2027년 기준표', 'https://www.guro.go.kr/health/contents.do?key=1329'],
    rows: [[4105000, 148783, 78389, null], [6721000, 243593, 176773, 247533], [8578000, 314028, 260569, 321680], [10395000, 374609, 327195, 390146], [12095000, 451683, 409593, 480371], [13694000, 516687, 479217, 565548]],
  },
};
const COLUMN = { work: 1, local: 2, mix: 3 };

const one = (set) => [...(set ?? [])][0];
export const premiumType = (a) => one(a.more.premiumType) ?? null;
export const premiumOf = (a) => Number(one(a.more.premium) ?? 0);

// 쉼표가 섞인 글에서 금액을 읽어 넣는다. 숫자가 없으면 비운다.
export function setPremium(a, text) {
  const { premium, ...rest } = a.more, n = Number(String(text).replace(/\D/g, '').slice(0, 8));
  a.more = n > 0 ? { ...rest, premium: new Set([String(n)]) } : rest;
}

// { year, people, income, limit, under, from }. under는 150% 안으로 보이면 true, 넘어 보이면 false, 알 수 없으면 null.
// 답이 모자라거나 그해의 표가 없으면 null.
export function premiumGuess(a, today) {
  const year = today.getFullYear(), people = Number(a.pick.people ?? 0), paid = premiumOf(a);
  const row = TABLES[year]?.rows[people - 1], limit = row?.[COLUMN[premiumType(a)]];
  if (!limit || !paid) return null;
  // 6명 이상은 가족이 더 많으면 기준도 올라가므로 넘는다고 하지 않는다.
  const under = paid <= limit ? true : people < 6 ? false : null;
  return { year, people, income: row[0], limit, under, from: TABLES[year].from };
}

const SAYS = { true: '150% 이하로 보여요', false: '150%를 넘어 보여요', null: '150%를 넘는지 알 수 없어요' };
export const guessTitle = ({ under }) => `중위소득 ${SAYS[under]}`;

// 금액을 적는 칸 아래의 글: { title, text }
export function premiumSays(a, today) {
  const type = premiumType(a), guess = premiumGuess(a, today);
  if (type === null) return null;
  if (type === 'dep') return { title: '내 이름으로 내는 보험료가 없어요', text: '보험료를 내는 가족의 금액을 확인한 뒤, 그 가족의 가입 종류로 다시 골라 주세요.' };
  if (!TABLES[today.getFullYear()]) return { title: '올해 기준표가 아직 없어요', text: '보건소나 주민센터에 확인하세요.' };
  if (!a.pick.people) return { title: '가족 수를 먼저 골라 주세요', text: '가족 수에 따라 기준 금액이 달라요.' };
  if (type === 'mix' && a.pick.people === '1') return { title: '혼자이면 직장이나 지역 가운데 하나를 골라 주세요', text: '둘 다 있는 경우는 2명부터 기준이 있어요.' };
  if (!guess) return null;
  return {
    title: guessTitle(guess),
    text: `${guess.year}년 ${guess.people}명${guess.people === 6 ? ' 이상' : ''} 가구의 150% 기준은 ${guess.people === 6 ? '6명일 때 ' : ''}건강보험료 월 ${comma(guess.limit)}원, 소득 월 ${won(guess.income)}이에요. 참고용 추정이라 실제 심사와 다를 수 있어요.`,
  };
}

// 산모·신생아 건강관리에 더하는 글. 추정일 뿐이라 맞는 조건으로 세지 않는다.
export function premiumFact(a, today) {
  const guess = premiumGuess(a, today);
  if (!guess) return null;
  return [`적은 건강보험료로는 ${guessTitle(guess)}. 참고용 추정이에요. ${guess.under ? '지원금은' : '그래도 되는 경우가 있는지'} 보건소에 확인하세요.`, guess.from];
}
