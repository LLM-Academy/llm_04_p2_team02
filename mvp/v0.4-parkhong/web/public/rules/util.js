// 여러 규칙에서 함께 쓰는 작은 도구. (app/lib/domain/util.dart를 옮김)

export const strings = (value) => value ?? [];

// 받침이 있으면 withFinal, 없으면 without를 붙인다. 예: 어머니를, 부모님을
export function josa(word, withFinal, without) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code % 28 !== 0 ? withFinal : without);
}

// 1000 → 1,000
export const comma = (n) => String(n).replace(/(\d)(?=(\d{3})+$)/g, '$1,');

// 1105000 → 110만 5천 원
export function won(n) {
  const man = Math.floor(n / 10000), rest = n % 10000;
  return `${[man > 0 && `${man}만`, rest > 0 && (rest % 1000 === 0 ? `${rest / 1000}천` : comma(rest))].filter(Boolean).join(' ')} 원`;
}

// 날짜는 모두 이 기기의 시각을 기준으로 한 날의 0시로 다룬다.
// new Date('2026-12-31')은 세계 표준시로 읽어 하루가 어긋날 수 있어 쓰지 않는다.
export function parseDay(iso) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}
export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const monthDay = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
export const dateOnly = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// 1970년 1월 1일부터 센 날
export const dayNumber = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
export const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);

// 월요일이 1, 일요일이 7
export const weekday = (d) => d.getDay() || 7;
