// 선택 사항: 답하면 결과가 달라지는 것만 골라 묻는다. 안 골라도 결과를 볼 수 있다.
// 무엇을 물을지는 지금 신청할 수 있는 지원에서 정한다. 자료가 바뀌면 질문도 저절로 바뀐다.
// "몇 가지 더"의 질문과 선택지는 app/lib/domain/more.dart를 옮긴 것.
import { EXTRA_GROUPS, extraChoices, groupsOf } from './extra.js';
import { weddedOptions } from './family.js';
import { PEOPLE_OPTIONS, householdNeed, incomeBands, incomeText, medianFor } from './household.js';
import { HISTORY, NONE, RANGES, UNKNOWN, checksIn, dateText } from './more.js';
import { PREMIUM_TYPES, premiumOf } from './premium.js';
import { Result } from './result.js';
import { TRAIN_QUESTIONS, asksTrainingEarly, trainingOptions } from './training.js';
import { comma, strings } from './util.js';

const INCOMES = [['0-3600', '3,600만 원 이하'], ['3600-5000', '5,000만 원 이하'], ['5000-7500', '7,500만 원 이하'], ['7500-99999', '7,500만 원 넘음']];
const YES = [['yes', '네'], ['no', '아니요']];

// 하나씩 고르는 질문. 답은 Answers.pick에 둔다.
const PICKS = {
  company: { title: '다니는 회사', options: [['sme', '중소기업'], ['big', '대기업·공공기관']] },
  staff: { title: '직원이 있나요?', options: [['none', '없어요'], ['some', '있어요']] },
  sales: { title: '2025년 매출', options: [['under', '1억 400만 원 미만'], ['over', '그 이상']] },
  insurance: { title: '고용보험이나 산재보험', options: [['yes', '가입했어요'], ['no', '안 했어요']] },
  income: { title: '내 연소득', hint: '세금 떼기 전', options: INCOMES },
  rent: { title: '집 계약', options: [['월세', '월세'], ['전세', '전세']] },
  house: { title: '내 이름으로 된 집', options: [['no', '없어요'], ['yes', '있어요']] },
  apart: { title: '부모님과 따로 사나요?', options: [['yes', '따로 살아요'], ['no', '함께 살아요']] },
  parentHome: { title: '부모님은 어떻게 사세요?', options: [['alone', '혼자 사세요'], ['couple', '두 분이 함께 사세요']] },
};

// "몇 가지 더"의 질문. 답은 Answers.more에 두고 저장하지 않는다.
const MORE = {
  deposit: { title: '보증금은 얼마인가요?', hint: '구하는 집이나 지금 사는 집' },
  head: { title: '세대주이거나 곧 세대주가 되나요?' },
  tenure: { title: '지금 회사에 얼마나 다녔나요?' },
  wage: { title: '한 달 월급은 얼마인가요?', hint: '세금 떼기 전' },
  hours: { title: '일주일에 몇 시간 일하나요?' },
  regular: { title: '정규직인가요?' },
  size: { title: '회사 직원은 몇 명인가요?' },
  kosaf: { title: '한국장학재단 학자금 대출이 있나요?' },
  history: { title: '참여했거나 받은 적이 있나요?', hint: '모두 골라 주세요' },
};

// 접어 둔 묶음에 적는 짧은 이름
const SHORT = {
  company: '회사', staff: '직원', sales: '매출', insurance: '고용·산재보험', income: '연소득', tenure: '다닌 기간', wage: '월급', hours: '일하는 시간', regular: '정규직', size: '직원 수',
  train: '듣는 교육', trained: '들은 교육', study: '학교·학원', past: '받은 수당·일자리', history: '참여 이력', kosaf: '학자금 대출', rent: '계약', house: '내 집', deposit: '보증금', head: '세대주', lived: '산 기간',
  single: '한부모', young: '12세 이하 아이', wedded: '혼인신고', apart: '부모님과', people: '가족 수', monthly: '가구 소득', premium: '건강보험료', parentAge: '나이', parentHome: '사는 모습', extra: '결혼, 학자금, 창업 등',
};
export const shortName = (key) => SHORT[key];

// 묶음의 이름과 그림, 들어가는 질문. 이 차례로 보여준다.
const GROUPS = {
  work: { icon: 'job', tint: 'lilac', keys: ['company', 'staff', 'sales', 'insurance', 'income', 'tenure', 'wage', 'hours', 'regular', 'size'] },
  study: { name: '교육과 수당', icon: 'cap', tint: 'mint', keys: ['train', 'trained', 'study', 'past', 'history', 'kosaf'] },
  house: { name: '집', icon: 'home', tint: 'sky', keys: ['rent', 'house', 'deposit', 'head', 'lived'] },
  kids: { name: '아이', icon: 'baby', tint: 'pink', keys: ['single', 'young'] },
  household: { name: '함께 사는 가족과 소득', icon: 'people', tint: 'aqua', keys: ['apart', 'people', 'monthly', 'premium'] },
  parent: { name: '부모님', icon: 'senior', tint: 'rose', keys: ['parentAge', 'parentHome'] },
  extra: { name: '해당하는 상황', icon: 'tiles', tint: 'apricot', keys: ['extra', 'wedded'] },
};
const nameOf = (group, a) => GROUPS[group].name ?? { work: '회사와 소득', self: '가게와 소득' }[a.pick.job] ?? '일과 소득';

export const isDone = (a, key) => {
  if (key === 'extra') return a.extra.size > 0;
  if (key === 'parentAge') return a.parentAge !== null;
  return a.pick[key] !== undefined || Boolean(a.more[key]?.size);
};

// 지금 조건에서 쓰이지 않는 답(예: 일을 그만두기 전에 고른 회사)은 고른 것으로 세지 않는다.
const fits = (a, key) => {
  const only = { company: 'work', tenure: 'work', wage: 'work', hours: 'work', regular: 'work', size: 'work', staff: 'self', sales: 'self', insurance: 'self' }[key];
  if (only) return a.pick.job === only;
  if (key === 'income') return a.pick.job !== 'none';
  if (key === 'single' || key === 'young') return a.has('kid') && (key === 'single' || Number(a.pick.nth) >= 2);
  if (key === 'wedded') return groupsOf(a).has('marry');
  return !key.startsWith('parent') || a.has('parent');
};

// 답이 있는 묶음의 이름. 내 조건에 적는다.
export const detailNames = (a) => Object.keys(GROUPS).filter((g) => GROUPS[g].keys.some((key) => fits(a, key) && isDone(a, key))).map((g) => nameOf(g, a));

// 선택 사항을 모두 비운 답
function bare(a) {
  const b = a.copy();
  for (const { keys } of Object.values(GROUPS)) for (const key of keys) delete b.pick[key];
  return Object.assign(b, { more: {}, parentAge: null, extra: new Set() });
}

// 기준 숫자들을 경계로 칸을 나눈다. 예: 2억 5천만 원 이하 / 2억 5천만 원 넘고 3억 원 이하 / 3억 원 넘음
function bands(key, checks) {
  const read = RANGES[key], cuts = new Map(); // 경계 숫자 → 그 숫자까지 아래 칸에 넣는지
  for (const c of checks) {
    if (c.min != null && !cuts.has(c.min)) cuts.set(c.min, false);
    if (c.max != null && !cuts.has(c.max)) cuts.set(c.max, true);
  }
  const at = [...cuts.keys()].sort((x, y) => x - y), last = at.at(-1);
  const upper = (n) => (cuts.get(n) ? `${read(n)} 이하` : `${read(n)}${key === 'wage' ? '보다 적음' : ' 안 됨'}`);
  return [
    [`:${at[0]}`, upper(at[0])],
    ...at.slice(1).map((n, i) => [`${at[i]}:${n}`, `${read(at[i])} ${cuts.get(at[i]) ? '넘고' : '이상'} ${upper(n)}`]),
    [`${last}:`, `${read(last)} ${cuts.get(last) ? '넘음' : '이상'}`],
  ];
}

function historyOptions(checks) {
  const bars = checks.map((c) => strings(c.bar)), used = new Set(bars.flat());
  // 언제 끝났는지 따로 보는 지원이 없으면 국민취업지원제도를 한 칸으로 묻는다.
  const together = bars.every((b) => b.includes('kua') === b.includes('kuaOld'));
  if (used.has('kua')) used.add('kuaOld'); // 끝난 지 6개월이 지난 사람이 고를 칸도 있어야 한다.
  const past = Object.entries(HISTORY).filter(([key]) => used.has(key)).flatMap(([key, text]) => {
    if (!together || !key.startsWith('kua')) return [[key, text]];
    return key === 'kua' ? [['kua+kuaOld', '국민취업지원제도']] : [];
  });
  return [...past, [NONE, '해당하는 것이 없어요']];
}

// 지원 자료의 more 칸에서 질문을 만든다. 같은 질문은 한 번만 묻고, 기준이 다르면 칸을 나눈다.
export function moreQuestions(supports) {
  const byKey = {};
  for (const s of supports) for (const c of checksIn(s)) (byKey[c.q] ??= []).push({ s, c });
  return Object.entries(byKey).filter(([key]) => MORE[key] || key === 'lived').map(([key, found]) => {
    const checks = found.map(({ c }) => c), base = { key, kind: 'more', many: key === 'history', ...MORE[key] };
    if (key === 'lived') return { ...base, title: `${dateText(checks[0].date)} 전부터 ${found[0].s.gu}에 살았나요?`, options: YES };
    return { ...base, options: key === 'history' ? historyOptions(checks) : RANGES[key] ? bands(key, checks) : YES };
  });
}

// 결과가 같은지 견주는 글. 지금 신청할 수 있는 지원의 판정과 확인할 것만 본다.
const look = (r) => r.supports.filter((x) => x.open).map((x) => [x.id, x.name, x.hard, ...x.ask, ...x.facts.map((f) => f.text)].join('|')).join('\n');

// 이 사람에게 물을 것들: [{ id, name, icon, tint, questions }]. 답을 골라도 질문이 사라지지 않게, 선택 사항을 비운 결과에서 정한다.
// 질문의 모양: key, kind(pick 하나 고르기, more 저장하지 않는 것, extra 상황, age 나이), title, hint, many, options [[값, 글]]
export function detailGroups(a, catalog, now) {
  const empty = bare(a), base = new Result(empty, catalog, now), before = look(base);
  const openIds = new Set(base.supports.filter((x) => x.open).map((x) => x.id));
  // 나이를 늘려 주는 특별한 경우에만 되는 지원(ageAsk)으로는 질문을 늘리지 않는다.
  const youth = catalog.youth.filter((s) => openIds.has(`a${s.id}`) && !(s.ageAsk && a.age > s.age[1]));
  const changes = (key, value) => {
    const b = empty.copy();
    b.pick[key] = value;
    return look(new Result(b, catalog, now)) !== before;
  };

  const found = new Map();
  for (const [key, q] of Object.entries(PICKS)) {
    if (q.options.some(([value]) => changes(key, value))) found.set(key, { key, kind: 'pick', ...q });
  }
  for (const q of moreQuestions(youth)) found.set(q.key, q);
  for (const [key, title] of [['study', '지금 학교나 학원에 다니나요?'], ['past', '받았거나 받고 있는 것이 있나요?']]) {
    const options = trainingOptions(key, youth.map((s) => s.id));
    if (options.length) found.set(key, { key, kind: 'more', many: true, title, hint: '모두 골라 주세요', options });
  }
  if (!asksTrainingEarly(a) || a.sample) for (const q of TRAIN_QUESTIONS) found.set(q.key, q);
  const { percents } = householdNeed({ supports: base.supports.filter((x) => x.open), catalog, answers: empty });
  found.set('people', { key: 'people', kind: 'pick', title: '나까지 몇 명이 함께 사나요?', columns: 3, options: PEOPLE_OPTIONS });
  if (percents.length && a.pick.people) {
    const options = incomeBands(medianFor(catalog, now), Number(a.pick.people), percents).filter(([value]) => value !== UNKNOWN);
    found.set('monthly', { key: 'monthly', kind: 'pick', title: '모두 합친 한 달 소득', hint: '세금 떼기 전', options });
  }
  // 소득을 모르는 사람이 어림해 보는 칸이라, 결과를 바꾸지 않아도 늘 묻는다.
  found.set('premium', { key: 'premium', kind: 'premium', title: '건강보험료로 소득 어림하기', hint: '몰라도 괜찮아요', options: PREMIUM_TYPES, used: openIds.has('b14') });
  // 아이를 키우는 사람에게만. 아이 수는 막내가 몇째인지로 알 수 있어 다시 묻지 않는다. 고른 상황(예: 마음건강)의 지원도 함께 본다.
  if (a.has('kid')) {
    const own = Object.assign(empty.copy(), { extra: new Set(a.extra) }), now0 = look(new Result(own, catalog, now));
    const changed = (key, value) => look(new Result(Object.assign(own.copy(), { more: { [key]: new Set([value]) } }), catalog, now)) !== now0;
    if (changed('single', 'yes')) found.set('single', { key: 'single', kind: 'more', title: '혼자 아이를 키우나요?', hint: '한부모 가정', options: YES });
    if (fits(a, 'young') && changed('young', '2')) found.set('young', { key: 'young', kind: 'more', title: '12세 이하 아이는 몇 명인가요?', options: [['1', '1명'], ['2', '2명 이상']] });
  }
  const wedded = weddedOptions(a, now);
  if (wedded.length) found.set('wedded', { key: 'wedded', kind: 'more', title: '혼인신고를 언제 했나요?', options: wedded });
  if (a.has('parent')) found.set('parentAge', { key: 'parentAge', kind: 'age', title: '부모님 나이' });
  found.set('extra', { key: 'extra', kind: 'extra', many: true, title: '해당하는 것을 모두 골라 주세요', options: extraChoices(a).map((key) => [key, EXTRA_GROUPS[key].ask]) });

  return Object.entries(GROUPS).map(([id, { icon, tint, keys }]) => {
    const questions = keys.filter((key) => found.has(key)).map((key) => found.get(key));
    return { id, name: nameOf(id, a), icon, tint, questions, done: questions.filter((q) => isDone(a, q.key)).length };
  }).filter((g) => g.questions.length);
}

// 고른 답을 짧게 적는 글. 접어 둔 묶음 아래에 보인다.
export function answerText(a, { key, kind, options }) {
  const named = (text) => (text ? `${kind === 'extra' ? '' : `${SHORT[key]} `}${text}` : '');
  if (kind === 'age') return a.parentAge === null ? '' : named(`${a.parentAge}세`);
  if (kind === 'premium') return named(premiumOf(a) && `월 ${comma(premiumOf(a))}원`);
  if (key === 'monthly') return named(incomeText(a.pick.monthly));
  const picked = kind === 'pick' ? new Set([a.pick[key]]) : kind === 'extra' ? a.extra : a.more[key] ?? new Set();
  const names = options.filter(([value]) => picked.has(value)).map(([value, text]) => (value === NONE ? '없음' : text));
  return named(names.length > 1 ? `${names[0]} 외 ${names.length - 1}개` : names[0]);
}

// 선택 사항을 비웠을 때와 견준 결과: 맞아 보이는 지원, 남은 확인할 것, 어려워 보여 뺀 지원
export function tally(r) {
  return { total: r.now.length, ok: r.now.filter((x) => x.verdict === 'ok').length, asks: r.now.reduce((n, x) => n + x.ask.length, 0), hard: r.hard.length };
}
