// "몇 가지 더"의 판정: 지원마다 따로 보는 조건을 답으로 맞음과 어려움으로 가른다. (app/lib/domain/more.dart를 옮김)
// 무엇을 묻고 얼마가 기준인지는 자료(youth.json의 more 칸)에 있다. 질문과 선택지는 detail.js에서 만든다.
//
// 답의 모양: { 질문: Set(고른 값) }. 범위로 묻는 값은 "25000:30000"처럼 적는다. (앞보다 많고 뒤까지)
import { comma, parseDay, strings } from './util.js';

export const UNKNOWN = 'unknown';
export const NONE = 'none';
export const APART = 'apart'; // 부모님과 따로 사는지. 선택 사항의 "함께 사는 가족"에서 묻는다.

// 25000(만 원) → 2억 5천만 원
function manText(n) {
  const eok = Math.floor(n / 10000), rest = n % 10000;
  return `${[eok > 0 && `${eok}억`, rest > 0 && (rest % 1000 === 0 ? `${rest / 1000}천만` : `${comma(rest)}만`)].filter(Boolean).join(' ')} 원`;
}

// 3077086 → 307만 7,086원
const wageText = (n) => (n % 10000 === 0 ? `${comma(n / 10000)}만 원` : `${Math.floor(n / 10000)}만 ${comma(n % 10000)}원`);

export function dateText(iso) {
  const d = parseDay(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 숫자 범위로 묻는 질문에서 숫자를 읽는 법
export const RANGES = {
  deposit: manText, // 보증금
  tenure: (n) => `${n}개월`, // 다닌 기간
  wage: wageText, // 월급
  hours: (n) => `${n}시간`, // 일하는 시간
  size: (n) => `${n}명`, // 직원 수
};

// 네, 아니요로 묻는 질문: 맞을 때, 어려울 때
const YES_NO = {
  head: ['세대주이거나 세대주가 될 예정입니다.', '세대주이거나 세대주가 될 예정이어야 해요.'],
  regular: ['정규직입니다.', '정규직이어야 해요.'],
  kosaf: ['한국장학재단 학자금 대출이 있습니다.', '한국장학재단 학자금 대출이 있어야 해요.'],
  [APART]: ['부모님과 따로 삽니다.', '부모님과 따로 살아야 해요.'],
};

// 참여하거나 받은 것
export const HISTORY = {
  pass13: '청년13(일+삶)통장',
  emergency: '비상금통장',
  asset: '다른 자산형성 지원 (청년내일저축계좌 등)',
  seekpay: '구직활동수당, 드림수당',
  workexp: '일경험드림',
  kua: '국민취업지원제도 (참여 중이거나 끝난 지 6개월 안 됨)',
  kuaOld: '국민취업지원제도 (끝난 지 6개월 지남)',
  dole: '실업급여 (지금 받는 중)',
};

export const checksIn = (s) => s.more ?? [];

// 조건 하나의 결과. ok가 null이면 아직 모름. text는 맞을 때의 말이나 어려운 이유.
function judge(s, c, more) {
  const none = { ok: null, text: '' };
  const key = c.q, picked = more[key];
  if (!picked?.size || picked.has(UNKNOWN)) return none;

  if (key === 'history') {
    const had = new Set([...picked].flatMap((value) => value.split('+')));
    const code = strings(c.bar).find((bar) => had.has(bar));
    if (!code) return { ok: true, text: '함께 받을 수 없는 참여 이력이 없습니다.' };
    return { ok: false, text: code === 'dole' ? '실업급여를 받는 중이라 어려워요.' : `${HISTORY[code].replace(/ \(.*\)$/, '')} 이력이 있어서 어려워요.` };
  }

  const [first] = picked;
  if (RANGES[key]) {
    const read = RANGES[key], [from, to] = first.split(':');
    const low = from === '' ? -1 : Number(from), high = to === '' ? Infinity : Number(to);
    const min = c.min ?? null, max = c.max ?? null;
    const what = { deposit: '보증금이', wage: '월급이', size: '회사 직원이' }[key] ?? '';
    if (min !== null && high <= min) {
      const text = {
        tenure: `지금 회사에 ${read(min)} 이상 다녀야 해요.`,
        hours: `일주일에 ${read(min)} 이상 일해야 해요.`,
        size: `직원이 ${read(min)} 이상인 회사여야 해요.`,
      }[key] ?? `${what} ${read(min)}보다 적어요.`;
      return { ok: false, text };
    }
    if (max !== null && low >= max) return { ok: false, text: `${what} ${read(max)}을 넘어요.` };
    if ((min === null || low >= min) && (max === null || high <= max)) {
      if (key === 'tenure') return { ok: true, text: `지금 회사에 ${read(min)} 이상 다녔습니다.` };
      if (key === 'hours') return { ok: true, text: `일주일에 ${read(min)} 이상 일합니다.` };
      if (key === 'size') return { ok: true, text: `직원이 ${read(min)} 이상인 회사입니다.` };
      if (min !== null && max !== null) return { ok: true, text: `${what} ${read(min)}에서 ${read(max)} 사이입니다.` };
      return { ok: true, text: max !== null ? `${what} ${read(max)} 이하입니다.` : `${what} ${read(min)} 이상입니다.` };
    }
    return none; // 자료의 기준이 바뀌어 예전 칸으로는 알 수 없음
  }

  const ok = first === 'yes';
  if (key === 'lived') {
    const since = `${dateText(c.date)} 전부터 ${s.gu}에`;
    return { ok, text: ok ? `${since} 살았습니다.` : `${since} 살았어야 해요.` };
  }
  return { ok, text: YES_NO[key][ok ? 0 : 1] };
}

const doneOf = (c) => (typeof c.done === 'string' ? [c.done] : strings(c.done));

// 답을 지원 하나의 맞는 조건과 확인할 것에 반영한다. hard가 비어 있지 않으면 어려운 이유다.
export function applyMore(s, more, { yes, ask }) {
  if (!Object.keys(more).length) return { yes, ask, hard: '' };
  const byText = new Map(), okText = []; // byText: 확인할 것의 글 → 그 글이 묻는 조건들과 맞았는지
  let hard = '';
  for (const c of checksIn(s)) {
    const { ok, text } = judge(s, c, more);
    const sure = c.unsure == null; // 기준을 확인하지 못한 조건으로는 맞다고도, 어렵다고도 하지 않음
    for (const t of doneOf(c)) byText.set(t, [...(byText.get(t) ?? []), { c, passed: ok === true && sure }]);
    if (!sure) continue;
    if (ok === true) okText.push(text);
    if (ok === false && !hard) hard = text;
  }
  const left = (t) => {
    const checks = byText.get(t) ?? [], open = checks.filter((x) => !x.passed);
    if (!checks.length || open.length === checks.length) return [t];
    // 글 하나에 조건이 여럿이면 남은 조건만 따로 적는다.
    return open.some((x) => x.c.alone == null) ? [t] : open.map((x) => x.c.alone);
  };
  return { yes: [...yes, ...okText], ask: ask.flatMap(left), hard };
}
