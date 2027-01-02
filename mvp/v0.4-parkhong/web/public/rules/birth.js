// 생년월일과 만 나이. 생년월일은 나이를 셈할 때만 쓰고 저장하지 않는다.
export const MIN_AGE = 15, MAX_AGE = 99;

// 만 나이. 올해 생일이 아직 안 지났으면 한 살 적다.
export function ageOn({ year, month, day }, today) {
  const passed = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (passed ? 0 : 1);
}

// 그 달의 날 수. 해를 모르면 2월을 29일로 본다.
export const daysIn = (year, month) => (month ? new Date(year ?? 2024, month, 0).getDate() : 31);

// 만 나이가 같아도 올해 생일이 지났는지에 따라 태어난 해가 둘로 갈린다. 12월 31일에는 모두 생일이 지났다.
export function bornYears(age, today) {
  const passed = today.getFullYear() - age, lastDay = today.getMonth() === 11 && today.getDate() === 31;
  return { passed, before: lastDay ? null : passed - 1 };
}

// 나이 아래에 적는 글: [태어난 해, 덧붙이는 말]
export function bornLines(age, birth, today) {
  if (age === null) return [];
  if (isWhole(birth) && ageOn(birth, today) === age) return [[`${birth.year}년생`, `${birth.month}월 ${birth.day}일 기준`]];
  const { passed, before } = bornYears(age, today);
  return [[`${passed}년생`, '올해 생일이 지났으면'], ...(before === null ? [] : [[`${before}년생`, '아직 안 지났으면']])];
}

// 생년월일을 모두 골랐는지
export const isWhole = (birth) => Boolean(birth?.year && birth.month && birth.day);

// 하나를 바꾼 생년월일. 2월 30일처럼 없는 날이 되면 날을 다시 고르게 한다.
export function changeBirth(birth, key, value) {
  const next = { year: null, month: null, day: null, ...birth, [key]: value };
  if (next.day > daysIn(next.year, next.month)) next.day = null;
  return next;
}
