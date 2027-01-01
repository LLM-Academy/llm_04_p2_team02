// 고른 답 → 지원 목록 → 보여줄 순서. (app/lib/domain/result.dart를 옮김)
// 타일의 자리를 정하는 부분(plan)은 tiles.js에 있다.
import { kinObject } from './answers.js';
import { extraSupports, groupsOf } from './extra.js';
import { apartOf, incomeWithin, medianFor } from './household.js';
import { applyFamily, newlyWed } from './family.js';
import { familySupports, shopSupports } from './life.js';
import { APART } from './more.js';
import { compareSenior, seniorSupports } from './senior.js';
import { applySaid } from './said.js';
import { Support, compareVerdict } from './support.js';
import { dateOnly, daysBetween, parseDay } from './util.js';
import { youthSupports } from './youth.js';

// 지원이 있을 수 있는 분야. 문화는 행사라서 따로 다룬다.
export const SUPPORT_FIELDS = ['home', 'money', 'job', 'family', 'shop', 'senior', 'extra', 'move'];

// 이사 단계마다 할 일을 보여줄 분야
const TODO_FIELDS = ['home', 'home', 'money', 'job'];

function supportsOf(a, catalog, now, { more, keep }) {
  const today = dateOnly(now), { stage, jobNow: job } = a, median = medianFor(catalog, today);
  const within = (percent) => incomeWithin(a, median, percent);
  const apart = apartOf(a);
  const youth = {
    age: a.age,
    gu: a.gu,
    job,
    stage,
    here: a.pick.live === 'yes',
    workGu: a.workplace,
    company: job === 'work' ? a.pick.company : null,
    income: job === 'work' || job === 'self' ? a.pick.income : null,
    rent: a.pick.rent,
    house: a.pick.house,
    wed: groupsOf(a).has('marry'),
    newly: newlyWed(a, more, today),
  };
  const out = [
    ...familySupports(a, today, { within, closed: catalog.closedLife }),
    ...shopSupports(a, today, { closed: catalog.closedLife }),
    ...youthSupports(catalog, youth, now, { more: apart ? { ...more, [APART]: new Set([apart]) } : more, within }),
    ...extraSupports(catalog, a, today, new Set(keep)),
  ];
  if (a.has('parent')) {
    const same = a.pick.parentSame === 'yes';
    const parent = {
      keyPrefix: 'c',
      age: a.parentAge,
      gu: same ? a.gu : a.pick.parentGu,
      moved: !same || stage !== 0,
      home: same ? (a.has('kid') ? 'three' : 'child') : a.pick.parentHome,
      who: a.parentName,
    };
    out.push(...seniorSupports(catalog, parent, today).sort(compareSenior));
  } else if (a.age >= 60) {
    out.push(...seniorSupports(catalog, { keyPrefix: 'd', age: a.age, gu: a.gu, moved: stage !== 0 }, today).sort(compareSenior));
  }
  return applyFamily(out, a, more, today);
}

// 조건을 모두 고른 뒤의 결과. 화면은 이 안의 값만 보여준다.
export class Result {
  // more는 저장하지 않는 선택 사항의 답. keep은 내 계획에 담은 지원의 번호로, "더 고르기"에서 고르지 않았어도 남긴다.
  constructor(answers, catalog, now, { more = answers.more, keep = [] } = {}) {
    this.answers = answers.copy();
    this.catalog = catalog;
    this.today = dateOnly(now);
    // 대출과 마감된 지원까지 모두
    this.supports = supportsOf(this.answers, catalog, now, { more, keep }).map((x) => applySaid(x, this.answers.said));
    // 끝나는 날이 지난 행사는 뺀다.
    this.culture = catalog.events.filter((e) => !e.end || daysBetween(this.today, parseDay(e.end)) >= 0).map((e) => new Support({ ...e, field: 'culture', short: e.name, verdict: 'none' }));

    const { supports, today } = this;
    // 지금 살펴볼 지원. 대출과, 답한 내용으로는 어려워 보이는 지원은 뺀다.
    this.now = supports.filter((x) => x.open && !x.aside && !x.hard);
    // 직접 고른 묶음에서 접수 중인지 모르는 것은 묶음 안에 남기므로 마감에 넣지 않는다.
    this.closed = supports.filter((x) => !x.open && !x.soon && !(x.unclear && x.field === 'extra'));
    this.hard = supports.filter((x) => (x.open || x.soon) && x.hard);
    this.ending = this.now.filter((x) => x.endsSoon(today));
    this.byField = Object.fromEntries(SUPPORT_FIELDS.map((f) => [f, this.now.filter((x) => x.field === f).sort(compareVerdict)]));
    this.byField.culture = this.culture;
    // 고른 묶음에서는 앞으로 열릴 것과 접수 중인지 모르는 것도 함께 보여준다. 건수(now)에는 넣지 않는다.
    this.byField.extra = supports.filter((x) => x.field === 'extra' && !x.aside && !x.hard && (x.open || x.soon || x.unclear));

    // 지금은 이 사람에게 보여줄 것이 없는 분야
    this.others = SUPPORT_FIELDS.filter((f) => !this.present(f) && f !== 'extra');
    if (this.closed.length || this.hard.length) this.others.push('closed');
    this.recommended = this.#recommend();
    this.rank = this.#rank();
  }

  inField(field) {
    return this.byField[field] ?? [];
  }

  loansOf(field) {
    return this.supports.filter((x) => x.aside && x.field === field && !x.hard);
  }

  // 날이 바뀌거나 자료가 새로 오면 보고 있던 지원이 없어질 수 있다. 그때는 null.
  find(id) {
    return [...this.supports, ...this.culture].find((x) => x.id === id) ?? null;
  }

  // 이사 단계의 할 일. 회사원에게만 맞는 일은 다른 사람에게 빼고 보여준다.
  todosOf(field) {
    const { stage, jobNow } = this.answers;
    if (stage === null || TODO_FIELDS[stage] !== field) return [];
    return this.catalog.todos[stage].filter((t) => jobNow === 'work' || !t.startsWith('회사에 다니면'));
  }

  present(field) {
    return this.inField(field).length > 0 || this.todosOf(field).length > 0;
  }

  // "12월 31일에 끝나는 지원"
  get endingTitle() {
    const days = new Set(this.ending.map((x) => x.endsOn.getTime()));
    if (days.size !== 1) return '곧 끝나는 지원';
    const { endsOn } = this.ending[0];
    return `${endsOn.getMonth() + 1}월 ${endsOn.getDate()}일에 끝나는 지원`;
  }

  // 가장 먼저 끝나는 지원까지 남은 날. 곧 끝나는 지원이 없으면 null.
  get daysLeft() {
    return this.ending.length ? Math.min(...this.ending.map((x) => daysBetween(this.today, x.endsOn))) : null;
  }

  whyOf(field) {
    const x = this.rank.find((r) => r.field === field);
    return x.bySituation || !x.picked ? x.why : '중요하다고 골라서';
  }

  // 추천 순서. 맞는지는 규칙이 판정하고, 여기서는 무엇을 먼저 보여줄지만 점수로 정한다.
  #recommend() {
    const fields = SUPPORT_FIELDS.filter((f) => this.present(f));
    // 볼 행사가 없으면 문화를 빼되, 보여줄 분야가 하나도 없게 두지는 않는다.
    if (this.culture.length || !fields.length) fields.push('culture');
    const ranked = fields.map((field) => {
      const list = this.inField(field), culture = field === 'culture';
      const end = list.filter((x) => x.endsSoon(this.today)).length, ok = list.filter((x) => x.verdict === 'ok').length;
      const situation = this.#situation(field);
      const base = situation?.score ?? (culture ? 8 : 10);
      const score = base + (culture ? 0 : Math.min(list.length * 0.3 + end, 4));
      const picked = this.answers.priority.includes(field);
      let why = `확인해 볼 지원 ${list.length}건`;
      if (situation) why = situation.why;
      else if (culture) why = '쉬는 날 가 볼 곳';
      else if (end > 0) why = `${this.endingTitle} ${end}건`;
      else if (ok > 0) why = `맞아 보이는 지원 ${ok}건`;
      return { field, score, why, bySituation: situation !== null, picked, weight: score + (picked ? 60 : 0), percent: 0 };
    });
    return ranked.sort((a, b) => b.score - a.score);
  }

  // 중요하다고 고른 분야를 앞으로 옮긴 순서. 비율이 메인화면 타일의 크기가 된다.
  #rank() {
    const list = [...this.recommended].sort((a, b) => b.weight - a.weight);
    const sum = list.reduce((n, x) => n + x.weight, 0);
    for (const x of list) x.percent = Math.floor((x.weight / sum) * 100);
    // 합이 100이 되게, 버린 소수점이 큰 것부터 1씩 더한다.
    const left = 100 - list.reduce((n, x) => n + x.percent, 0);
    const rest = new Map(list.map((x) => [x, (x.weight / sum) * 100 - x.percent]));
    for (const x of [...list].sort((a, b) => rest.get(b) - rest.get(a)).slice(0, left)) x.percent += 1;
    return list;
  }

  // 급한 상황일수록 점수가 크다. 같은 분야는 처음 맞는 줄만 쓴다.
  #situation(field) {
    const a = this.answers, { stage, jobNow } = a;
    const is = (score, why) => ({ score, why });
    if (field === 'home' && stage === 0) return is((a.pick.live === 'no' && { m1: 60, m3: 58, later: 44, unk: 50 }[a.pick.when]) || 60, '이사 전에 할 일이 있어서');
    if (field === 'home' && stage === 1) return is(60, '막 이사해서');
    if (field === 'family' && a.has('preg')) return is(54, a.pick.sex === 'm' ? '배우자가 임신 중이라서' : '임신 중이라서');
    if (field === 'family' && a.has('kid')) return is(54, '아이를 키워서');
    if (field === 'senior' && a.has('parent') && (a.parentAge ?? 65) >= 65) return is(48, `${kinObject(a.parentName)} 모셔서`);
    if (field === 'senior' && a.age >= 65) return is(46, '65세가 넘어서');
    if (field === 'job' && jobNow === 'seek') return is(40, '일을 찾고 있어서');
    if (field === 'money' && stage === 2) return is(36, '이사한 첫 달이라서');
    if (field === 'job' && stage === 3) return is(34, '이사하고 3개월 안이라서');
    if (field === 'extra') return is(42, a.has('wed') && groupsOf(a).size === 1 ? '결혼을 준비해서' : '직접 고른 상황이라서');
    if (field === 'shop' && jobNow === 'self') return is(30, '가게를 해서');
    return null;
  }
}
