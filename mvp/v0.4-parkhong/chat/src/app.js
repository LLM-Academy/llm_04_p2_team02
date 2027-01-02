// 앱의 자료와 판정 규칙으로 지원을 찾는다. 앱과 챗봇의 답이 달라지지 않게, 자료와 규칙을 베끼지 않고 앱의 것을 그대로 부른다.
// 앱에서는 일, 아이, 부모님을 고르지만 챗봇은 나이와 구만 안다. 모르는 것은 가능한 답을 모두 넣어 보고,
// 하나라도 맞으면 남긴다. 어떤 답을 넣어도 물어야 하는 것만 "확인할 것"으로 보여준다.
import extra from '../../app/assets/data/extra.json' with { type: 'json' };
import guide from '../../app/assets/data/guide.json' with { type: 'json' };
import senior from '../../app/assets/data/senior.json' with { type: 'json' };
import youth from '../../app/assets/data/youth.json' with { type: 'json' };
import { GU_NAMES } from '../../web/public/rules/answers.js';
import { makeCatalog } from '../../web/public/rules/catalog.js';
import { EXTRA_GROUPS, extraSupports } from '../../web/public/rules/extra.js';
import { familySupports, shopSupports } from '../../web/public/rules/life.js';
import { linkOf } from '../../web/public/rules/links.js';
import { seniorSupports } from '../../web/public/rules/senior.js';
import { LOAN } from '../../web/public/rules/support.js';
import { comma, dateOnly, daysBetween, parseDay } from '../../web/public/rules/util.js';
import { youthSupports } from '../../web/public/rules/youth.js';
// tags 앱 지원마다 붙인 태그, who 가족·소상공인 지원의 대상, same 챗봇 번호 → 앱 번호(같은 지원),
// keepAge 챗봇에서 다르게 두기로 한 나이 (8번, 2027-01-01 박홍 결정)
import table from '../config/app.json' with { type: 'json' };
import own from '../data/policies.json' with { type: 'json' };
import { todayInKorea } from './search.js';

const catalog = makeCatalog({ youth, senior, extra, guide });
const chatYouth = { ...catalog, youth: youth.map((s) => (table.keepAge[`a${s.id}`] ? { ...s, age: table.keepAge[`a${s.id}`] } : s)) };
const raw = new Map([...chatYouth.youth.map((s) => [`a${s.id}`, s]), ...extra.map((s) => [`x${s.id}`, s]), ...senior.map((s) => [`s${s.id}`, s])]);
const ownOf = new Map(Object.entries(table.same).map(([id, app]) => [app, own.find((p) => p.id === id)]));

const JOBS = { work: '회사에 다니는 사람', seek: '일자리를 찾는 사람', student: '학생', self: '자영업자·프리랜서' };
// 나이를 모르면 서비스 대상(만 19~39세)을 모두 넣어 본다.
const ALL_AGES = Array.from({ length: 21 }, (_, i) => 19 + i);
const SENIOR_AGE = 60; // 앱에서 본인의 노인복지 지원을 보여주기 시작하는 나이

const unique = (list) => [...new Set(list)];

// 오늘 물으면 한국의 지금 시각으로, 시연용 날짜면 그날 0시로 본다.
function clock(today) {
  if (today !== todayInKorea()) return parseDay(today);
  return new Date(new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(' ', 'T'));
}

// 아이나 임신에 관한 지원은 아이의 나이와 몇째인지에 따라 달라서, 있을 수 있는 집을 모두 넣어 본다.
function families(gu, today) {
  const home = (has, values) => ({ gu, stage: null, jobNow: 'self', workplace: null, kidKnown: false, ...values, has: (who) => who === has });
  const kids = [0, 13, 36].flatMap((months) => ['1', '2', '3'].map((nth) => {
    const born = new Date(today.getFullYear(), today.getMonth() - months, 1);
    return home('kid', { kidKnown: true, kidYear: born.getFullYear(), kidMonth: born.getMonth() + 1, pick: { nth } });
  }));
  return [...kids, home('preg', { pick: {} })];
}

// 넣어 본 답마다 나온 지원을 모은다. { 지원, 구, 일 }
function candidates(ages, gus, now) {
  const today = dateOnly(now), closed = catalog.closedLife, out = [];
  const add = (list, gu, job = null) => out.push(...list.map((x) => ({ x, gu, job })));
  for (const gu of gus) {
    for (const age of ages) {
      for (const job of Object.keys(JOBS)) add(youthSupports(chatYouth, { age, gu, job }, now), gu, job);
      add(extraSupports(catalog, { age, gu, extra: Object.keys(EXTRA_GROUPS), has: () => false }, today), gu);
    }
    for (const home of families(gu, today)) add(familySupports(home, today, { closed }), gu);
    add(shopSupports({ jobNow: 'self', gu, workplace: null, pick: {} }, today, { closed }), gu);
    const age = ages.length <= 2 && ages.at(-1) >= SENIOR_AGE ? ages.at(-1) : null; // 본인 나이. 부모님 나이는 묻지 않는다.
    add(seniorSupports(catalog, { keyPrefix: 's', age, gu, moved: true }, today), gu);
  }
  return out;
}

const incomeOf = (s) => {
  if (s?.income != null) return { incomeStatus: 'limited', incomeCondition: `연소득 ${comma(s.income)}만 원 이하${s.med != null ? `, 가구 중위소득 ${s.med}% 이하` : ''}` };
  return s?.med != null ? { incomeStatus: 'limited', incomeCondition: `가구 중위소득 ${s.med}% 이하` } : { incomeStatus: 'unknown', incomeCondition: null };
};

const ageOf = (s) => {
  const [ageMin, ageMax] = s.age ?? [s.min ?? null, s.max ?? null];
  return { ageStatus: ageMin === null && ageMax === null ? 'unknown' : 'limited', ageMin, ageMax };
};

// 누구를 위한 지원인지. 나이 칸으로 다 말할 수 없는 것만 적는다.
function targetOf(id, s, jobs, gus) {
  if (table.who[id]) return table.who[id];
  if (id[0] === 's') {
    const min = (gus.length === 1 && s.rule.minBy?.[gus[0]]) || s.rule.min;
    return min ? `만 ${min}세 이상 어르신` : '어르신';
  }
  return id[0] === 'a' && jobs.length < Object.keys(JOBS).length ? jobs.map((job) => JOBS[job]).join(', ') : null;
}

// 나이와 소득 칸. 앱의 자료에 없고 챗봇이 모아 둔 자료에는 있으면 그 값을 쓴다. 둘 다 모르면 "확인 필요"다.
function conditionsOf(id, s, old) {
  if (id[0] !== 'a' && id[0] !== 'x') return { ageStatus: null, incomeStatus: null };
  const age = ageOf(s), income = incomeOf(s), known = (key) => old && old[`${key}Status`] !== 'unknown';
  return {
    ...(age.ageStatus === 'unknown' && known('age') ? { ageStatus: old.ageStatus, ageMin: old.ageMin, ageMax: old.ageMax } : age),
    ...(known('income') ? { incomeStatus: old.incomeStatus, incomeCondition: old.incomeCondition } : income),
  };
}

// 같은 지원으로 나온 것들을 카드 하나로 만든다.
function toPolicy(id, found, gus, ownGu) {
  const s = raw.get(id), list = found.map(({ x }) => x), [x] = list, open = list.find((y) => y.open) ?? x;
  const gu = s?.gu ?? s?.rule?.gu ?? ownGu, link = linkOf(open);
  return {
    id,
    app: true,
    title: x.name,
    region: [gu ? `광주 ${gu}` : s?.by === '정부' ? '전국' : '광주'],
    by: gu ?? { 시: '광주시', 정부: '정부', 구: '구청' }[s?.by] ?? null,
    tags: table.tags[id],
    target: targetOf(id, s, unique(found.map(({ job }) => job)), gus),
    ...conditionsOf(id, s, ownOf.get(id)),
    applyText: unique(list.map((y) => y.when)).join('\n'),
    status: open.open ? null : open.closedText, // 예정이거나 접수 중인지 모르는 것
    benefit: unique(list.map((y) => y.get)).join('\n'),
    asks: x.ask.filter((text) => list.every((y) => y.ask.includes(text))),
    loan: LOAN[x.loan].sentence,
    checked: [link.note, x.source && `${x.source}로만 확인했어요.`, x.note].filter(Boolean).join(' '),
    url: x.url,
    linkTitle: link.title,
  };
}

// 문화 행사. 앱의 문화 칸과 같은 것을 보여준다.
const events = (today) => catalog.events.filter((e) => !e.end || daysBetween(today, parseDay(e.end)) >= 0).map((e) => {
  const link = linkOf({ ...e, open: true });
  return { id: e.id, app: true, title: e.name, region: ['광주'], by: null, tags: ['문화'], ageStatus: null, incomeStatus: null, applyText: e.when, benefit: e.get, asks: [], loan: '', checked: link.note, url: e.url, linkTitle: link.title };
});

// 접수가 끝난 것은 뺀다. "예정"과 "접수 확인"은 앱과 같은 말을 붙여 남긴다.
const visible = (x) => x.open || x.soon || x.unclear;

export function appPolicies({ ages, district }, today) {
  const now = clock(today), gus = district ? [district] : GU_NAMES;
  const byId = new Map();
  for (const one of candidates(ages ?? ALL_AGES, gus, now)) {
    if (!visible(one.x)) continue;
    if (!byId.has(one.x.id)) byId.set(one.x.id, []);
    byId.get(one.x.id).push(one);
  }
  const out = [];
  for (const [id, found] of byId) {
    const text = (gu) => JSON.stringify(unique(found.filter((one) => one.gu === gu).map(({ x }) => [x.name, x.get, x.when].join('\n'))));
    const at = unique(found.map(({ gu }) => gu));
    // 가족 지원은 구마다 금액과 전화번호가 다르다. 구를 모르면 구별로 나눠 보여준다.
    const split = id[0] === 'b' && (at.length < gus.length || at.some((gu) => text(gu) !== text(at[0])));
    if (split) for (const gu of at) out.push(toPolicy(id, found.filter((one) => one.gu === gu), gus, gu));
    else out.push(toPolicy(id, found, gus, null));
  }
  return [...out, ...events(dateOnly(now))];
}

// 챗봇에만 있는 지원. 앱에도 있는 것은 위에서 앱의 값으로 보여주므로 뺀다.
export const ownPolicies = own.filter((p) => !table.same[p.id]);

export const findPolicies = (conditions, today) => [...appPolicies(conditions, today), ...ownPolicies];
