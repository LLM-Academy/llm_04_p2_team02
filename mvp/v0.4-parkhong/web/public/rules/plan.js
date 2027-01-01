// 내 계획: 담은 지원이 어디까지 왔는지, 언제 무엇을 물어볼지. AI 없이 날짜로만 정한다.
// 실제로 신청했는지는 알 수 없어서, 짐작하지 않고 이용자에게 물어본다.
// (app/lib/domain/progress.dart와 내 계획에 쓰는 review, daily, app_state의 규칙을 옮김)
// 웹에서는 알림을 보낼 수 없어서, 앱의 "다음에 알려드려요"는 "다음에 다시 보기"로 적는다.
import { compareVerdict } from './support.js';
import { addDays, daysBetween, isoDate, josa, monthDay, parseDay } from './util.js';
import { openedText } from './words.js';

export const STAGE = {
  picked: '신청 전',
  applying: '신청 중',
  waiting: '결과 기다리는 중',
  selected: '선정됐어요',
  done: '받았어요',
  later: '다음에 다시 보기', // 떨어졌거나 때를 놓쳐서, 다음에 열릴 때 다시 보기로 한 것
};
const isActive = (p) => p.stage !== 'done' && p.stage !== 'later';

// 물어볼 것의 종류. 같은 날이면 뒤에 있는 것이 더 급하다.
const KINDS = ['start', 'finish', 'result', 'contract', 'reopen', 'endsSoon', 'missed'];

// 진행 상황 p: stage, since(이 단계가 된 날), on(결과 발표일이나 서류 기한. 모르면 null),
// seen("아직이에요"라고 마지막으로 답한 날), asked(확인할 것을 물어봤는지), data(그때 자료의 버전)
const progress = (stage, since, more = {}) => ({ stage, since, on: null, seen: null, asked: false, data: null, ...more });

// 끝나는 날. 담기 전에 이미 지난 날이면 지난번 신청의 마감일이므로 쓰지 않는다.
const endOf = (x, p) => (x.endsOn && x.endsOn < p.since ? null : x.endsOn);

// 이 단계에서 지켜야 할 날. 없으면 null.
export const dueOf = (x, p) => (p.stage === 'picked' || p.stage === 'applying' ? endOf(x, p) : p.on);

// 지난번에 열린 날로 셈한 다음 때(expected)와 그 지난날(last). 올해도 같은 날 열린다는 뜻이 아니라, 공고를 확인해 볼 때다.
export function nextOpening(x, from) {
  let best = null;
  for (const last of x.opens) {
    let expected = new Date(from.getFullYear(), last.getMonth(), last.getDate());
    if (expected < from) expected = new Date(from.getFullYear() + 1, last.getMonth(), last.getDate());
    if (expected > last && (!best || expected < best.expected)) best = { expected, last };
  }
  return best;
}

// 이 단계에서 물어볼 날들. 날짜 순서.
export function checksOf(x, p) {
  const end = endOf(x, p), { since, on } = p;
  const at = (base, days, kind) => (base ? days.map((n) => ({ on: addDays(base, n), kind })) : []);
  const byStage = {
    picked: () => [
      ...[...at(since, [3, 7], p.stage === 'picked' ? 'start' : 'finish'), ...at(end, [-3, -1, 0], 'endsSoon')].filter((c) => !end || c.on <= end),
      ...at(end, [1], 'missed'),
    ],
    waiting: () => (on ? at(on, [0, 3], 'result') : at(since, [14, 30], 'result')),
    selected: () => (on ? at(on, [-3, -1, 0, 1], 'contract') : at(since, [3, 7], 'contract')),
    later: () => at(nextOpening(x, addDays(since, 1))?.expected, [-7, 0], 'reopen'),
    done: () => [],
  };
  byStage.applying = byStage.picked;
  return byStage[p.stage]().filter((c) => c.on > since).sort((a, b) => a.on - b.on || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
}

// 오늘까지 물어봤어야 하는데 아직 답하지 않은 것. 없으면 null.
export function questionOf(x, p, today) {
  return checksOf(x, p).filter((c) => c.on <= today && (!p.seen || c.on > p.seen)).at(-1)?.kind ?? null;
}

// 물어보는 말
export function questionText(kind, x, p, today) {
  const left = (d) => daysBetween(today, d);
  switch (kind) {
    case 'start': return '담아 둔 지원이에요. 살펴보셨나요?';
    case 'finish': return '신청하던 지원이에요. 끝내셨나요?';
    case 'missed': return `${monthDay(x.endsOn)}에 끝났어요. 신청하셨나요?`;
    case 'reopen': return openedText(nextOpening(x, addDays(p.since, 1)).last);
    case 'result': return `${p.on && left(p.on) === 0 ? '오늘 결과가 나오는 날이에요.' : '결과가 나왔나요?'} 문자, 메일, 누리집을 확인해 보세요.`;
    case 'contract':
      if (p.on && left(p.on) < 0) return `${monthDay(p.on)}이 기한이었어요. 약정이나 서류를 내셨나요?`;
      return `${p.on ? `${monthDay(p.on)}까지 약정이나 서류를 내야 해요.` : '약정이나 서류를 낼 기한이 있는지 확인하셨나요?'} 놓치면 포기한 것으로 볼 수 있어요.`;
    default: { // endsSoon
      const days = left(x.endsOn);
      if (days <= 0) return `${x.endsText(today)}. 신청하셨나요?`;
      return `${days === 1 ? x.endsText(today) : `${days}일 남았어요`}. 이어서 해 볼까요?`;
    }
  }
}

// 다음에 할 일을 짧게. 지킬 날이 지났으면 어떻게 됐는지 알려 달라고 한다.
export function nextText(x, p, today) {
  const due = dueOf(x, p), late = due !== null && due < today;
  switch (p.stage) {
    case 'picked': return late ? '신청했는지 알려주기' : x.ask.length && !p.asked ? '물어보기' : '신청 시작하기';
    case 'applying': return late ? '신청했는지 알려주기' : '신청 끝내기';
    case 'waiting': return !due ? '결과 기다리기' : late ? '결과 확인하기' : `${monthDay(due)} 결과 보기`;
    case 'selected': return !due ? '약정·서류 챙기기' : late ? '서류를 냈는지 알려주기' : `${monthDay(due)}까지 서류 내기`;
    case 'done': return '받았어요';
    default: return '다음에 열릴 때 보기';
  }
}

// "D-2", 오늘이면 "오늘". 한 달보다 멀거나 지났으면 빈 글.
export function dDay(due, today) {
  const n = due ? daysBetween(today, due) : -1;
  return n < 0 || n > 31 ? '' : n === 0 ? '오늘' : `D-${n}`;
}

// 지금 단계와 지킬 날. 예: 신청 중 · 마감 12월 31일 · D-1
export function planLine(x, p, today) {
  if (p.stage === 'later') {
    const next = nextOpening(x, today);
    return next ? `${next.last.getFullYear()}년에는 ${monthDay(next.last)}에 열렸어요` : '언제 열리는지 자료가 없어요';
  }
  const due = dueOf(x, p), name = { waiting: '결과 발표', selected: '서류 기한' }[p.stage] ?? '마감';
  return [STAGE[p.stage], due && `${name} ${monthDay(due)}`, dDay(due, today)].filter(Boolean).join(' · ');
}

// 결과 발표일이나 서류 기한을 넣으면 무엇이 좋은지와, 넣지 않으면 언제 물어보는지
export function dateHint(x, p, today) {
  const next = checksOf(x, p).find((c) => c.on > today), ask = next ? monthDay(next.on) : '';
  if (p.stage === 'waiting') return `결과는 신청한 곳에서 알려줘요. ${ask && `${ask}에 결과가 나왔는지 물어볼게요. `}나오는 날을 알면 넣어 주세요.`;
  return `기한을 알면 넣어 주세요. 그 전에 내 계획에서 알려드려요.${ask && ` 모르면 ${ask}에 물어볼게요.`}`;
}

// 단계를 바꿀 때 고르는 말. null은 그만두기.
export const choicesOf = (x, p) => [
  ['picked', '아직 시작하지 않았어요'],
  ['applying', '신청하는 중이에요'],
  ['waiting', '신청하고 결과를 기다려요'],
  ['selected', '선정됐어요'],
  ...(x.aside ? [] : [['done', '혜택을 받았어요']]),
  ['later', p.stage === 'waiting' ? '안 됐어요' : '이번에는 못 했어요'],
  [null, '그만하고 싶어요'],
];

// 할 일 차례: 지킬 날이 가까운 것부터, 그다음은 조건이 맞아 보이는 것부터. 정해진 날이 없으면 맨 뒤.
const planOrder = (items) => [...items].sort(([x, p], [y, q]) => {
  const a = dueOf(x, p)?.getTime() ?? Infinity, b = dueOf(y, q)?.getTime() ?? Infinity;
  return a === b ? compareVerdict(x, y) : a - b;
});

// 지금 할 수 있는 것부터. 결과를 기다리는 것은 할 일이 없으므로 뒤로 둔다.
export const nextUp = (active) => active.find(([, p]) => p.stage !== 'waiting') ?? active[0];

// 함께 받을 수 없는지. 자료에는 한쪽에만 적혀 있어도 서로 마찬가지다.
export const inConflict = (a, b) => a.conflict === b.id || b.conflict === a.id;

// 함께 받을 수 없는 지원의 짝
export const conflictsIn = (items) => items.flatMap((a) => items.filter((b) => a.id < b.id && inConflict(a, b)).map((b) => [a, b]));

// 나란히 비교할 둘. 지금 접수하는 것을 앞에 둔다. 하나라도 목록에 없거나 함께 받을 수 있는 짝이면 null.
export function comparePair(r, idA, idB) {
  const a = r.find(idA), b = r.find(idB);
  if (!a || !b || !inConflict(a, b)) return null;
  return b.open && !a.open ? [b, a] : [a, b];
}

export function conflictText(a, b) {
  const closed = [a, b].filter((x) => !x.open);
  return `${josa(a.name, '과', '와')} ${josa(b.name, '은', '는')} 함께 받을 수 없어요. ${closed.length === 1 ? `지금은 ${closed[0].name} 접수가 끝났어요.` : '하나를 골라야 해요.'}`;
}

// 자료의 버전 a가 b보다 새것인지. 예: 2026-12-31.2 > 2026-12-31
function isNewer(a, b) {
  const parts = (v) => [v.slice(0, 10), v.length > 10 ? Number(v.slice(11)) || 0 : 1];
  const [dayA, n] = parts(a), [dayB, m] = parts(b);
  return dayA === dayB ? n > m : dayA > dayB;
}

// 담은 뒤에 바뀐 것. 최근 2주만 본다. 담은 날과 자료가 바뀐 날이 같으면 앞뒤를 알 수 없어서 자료의 버전으로 견준다.
export function changesOf(x, p, catalog, today) {
  const later = (n) => (n.version && p.data ? isNewer(n.version, p.data) : n.date > p.since);
  const recent = catalog.news.filter((n) => daysBetween(n.date, today) >= 0 && daysBetween(n.date, today) <= 14 && later(n));
  return [...new Set(recent.flatMap((n) => n.changed[x.dataKey] ?? []))];
}

// 담은 지원 모두. 담은 차례를 지킨다.
export class Plan {
  #items = new Map(); // 지원 번호 → { name, p }. 이름은 목록에서 빠져도 무엇이었는지 알 수 있게 적어 둔다.

  get ids() {
    return [...this.#items.keys()];
  }

  of(id) {
    return this.#items.get(id)?.p ?? null;
  }

  isActive(id) {
    return this.#items.has(id) && isActive(this.of(id));
  }

  // 단계를 옮긴다. 처음이면 담는다.
  move(x, stage, today, version) {
    this.#items.set(x.id, { name: x.name, p: progress(stage, today, { data: version }) });
  }

  // 지금 단계는 그대로 두고 날짜(on), 물어봤는지(asked), 답한 날(seen)만 고친다. 날짜를 고치면 답한 날은 지운다.
  edit(id, values) {
    const item = this.#items.get(id);
    this.#items.set(id, { ...item, p: { ...item.p, ...('on' in values && { seen: null }), ...values } });
  }

  remove(id) {
    this.#items.delete(id);
  }

  // 되돌릴 때 쓰는 지금 모습. 담지 않았으면 undefined.
  snapshot(id) {
    return this.#items.get(id);
  }

  restore(id, item) {
    if (item) this.#items.set(id, item);
    else this.remove(id);
  }

  // 결과 r의 목록에 있는 것만 묶음별로 나눈다. active는 할 일 차례, asking은 오늘 확인할 것, hidden은 지금 목록에 없는 것.
  groups(r) {
    const found = new Map(r.supports.map((x) => [x.id, x]));
    const items = this.ids.filter((id) => found.has(id)).map((id) => [found.get(id), this.of(id)]);
    const active = planOrder(items.filter(([, p]) => isActive(p))), asks = ([x, p]) => questionOf(x, p, r.today) !== null;
    return {
      active,
      asking: active.filter(asks),
      rest: active.filter((item) => !asks(item)),
      later: items.filter(([, p]) => p.stage === 'later'),
      received: items.filter(([, p]) => p.stage === 'done'),
      hidden: this.ids.filter((id) => !found.has(id) && isActive(this.of(id))).map((id) => ({ id, ...this.#items.get(id) })),
    };
  }

  toJSON() {
    const day = (d) => (d ? isoDate(d) : undefined);
    return this.ids.map((id) => {
      const { name, p } = this.#items.get(id);
      return { id, name, ...p, since: isoDate(p.since), on: day(p.on), seen: day(p.seen) };
    });
  }

  static fromJSON(list = []) {
    const plan = new Plan(), day = (text) => (text ? parseDay(text) : null);
    for (const { id, name, stage, since, on, seen, asked, data } of list) {
      if (STAGE[stage]) plan.restore(id, { name, p: progress(stage, parseDay(since), { on: day(on), seen: day(seen), asked: asked === true, data: data ?? null }) });
    }
    return plan;
  }
}
