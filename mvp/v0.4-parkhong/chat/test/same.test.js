// 챗봇과 앱의 답이 같은지. 앱의 화면이 쓰는 Result와, 챗봇이 찾은 것을 여러 사람과 날짜로 견준다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Answers, GU_NAMES } from '../../web/public/rules/answers.js';
import { makeCatalog } from '../../web/public/rules/catalog.js';
import { EXTRA_GROUPS } from '../../web/public/rules/extra.js';
import { Result } from '../../web/public/rules/result.js';
import { parseDay } from '../../web/public/rules/util.js';
import { findPolicies, ownPolicies } from '../src/app.js';
import { toItem } from '../src/present.js';
import { search } from '../src/search.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const data = (name) => read(`../../app/assets/data/${name}.json`);
const catalog = makeCatalog({ youth: data('youth'), senior: data('senior'), extra: data('extra'), guide: data('guide'), meta: data('meta') });
const table = read('../config/app.json'), { tags, situations } = read('../config/tags.json');
const DAYS = ['2026-12-30', '2026-12-31', '2027-01-02', '2027-01-05', '2027-08-01'];

const ask = (conditions, day, policies = findPolicies) => {
  const { items, more } = search(policies, conditions, day, situations);
  return [...items, ...more].map(({ policy }) => policy);
};
// 태그마다 물어서 나온 것을 모두 모은다. 번호 → 카드들(가족 지원은 구별로 나뉠 수 있다)
const askAll = (conditions, day) => {
  const all = new Map(), once = findPolicies({ ages: [conditions.age, conditions.age], district: conditions.district }, day);
  for (const tag of Object.keys(tags)) for (const p of ask({ ...conditions, tags: [tag] }, day, once)) all.set(p.id, [...(all.get(p.id) ?? []), p]);
  return all;
};

const JOBS = [{ job: 'work' }, { job: 'self' }, { job: 'none', now: 'seek' }, { job: 'none', now: 'student' }];
// 앱에서 이 나이와 구로 고를 수 있는 사람들. 더 고르기는 모두 고른다.
const people = (age, gu, day) => JOBS.flatMap((job) => [
  { family: [] }, { family: ['preg', 'parent'] }, { family: ['kid', 'wed', 'multi'], months: 1 }, { family: ['kid'], months: 20 },
].map(({ family, months }) => {
  const born = parseDay(day);
  born.setMonth(born.getMonth() - (months ?? 0), 1);
  return new Answers({
    age, family, extra: Object.keys(EXTRA_GROUPS),
    ...(months && { kidYear: born.getFullYear(), kidMonth: born.getMonth() + 1 }),
    pick: { gu, live: 'yes', since: 'no', nth: '1', parentSame: 'yes', ...job },
  });
}));

// 앱의 번호 → 챗봇의 번호. 부모님 지원은 앱에서 c, 챗봇에서 s로 시작한다.
const idOf = ({ id }) => (id[0] === 'c' ? `s${id.slice(1)}` : id);
const shown = (x) => !x.hard && (x.open || x.soon || (x.unclear && x.field === 'extra'));
const words = (x) => [x.name ?? x.title, x.get ?? x.benefit, x.when ?? x.applyText];

test('앱이 보여주는 지원은 챗봇도 같은 내용으로 찾아 주고, 앱에서 끝난 지원은 챗봇도 찾아 주지 않는다', () => {
  let compared = 0;
  for (const day of DAYS) for (const gu of GU_NAMES) for (const age of [19, 27, 35, 39]) {
    const chat = askAll({ age, district: gu }, day), app = new Set();
    for (const person of people(age, gu, day)) {
      const result = new Result(person, catalog, parseDay(day));
      for (const x of [...result.supports.filter(shown), ...result.culture]) {
        const cards = chat.get(idOf(x)), where = `${day} ${gu} ${age}세 ${x.id} ${x.name}`;
        app.add(idOf(x));
        assert.ok(cards, `챗봇에 없음: ${where}`);
        const [name, get, when] = words(x);
        assert.ok(cards.some((p) => p.title === name && p.benefit.split('\n').includes(get) && p.applyText.split('\n').includes(when)), `내용이 다름: ${where}`);
        compared++;
      }
    }
    for (const [id, [p]] of chat) {
      if (p.app && !app.has(id) && id[0] !== 's' && id[0] !== 'b') assert.equal(p.status, '접수 중인지 확인 필요', `앱에 없음: ${day} ${gu} ${age}세 ${id} ${p.title}`);
    }
  }
  assert.ok(compared > 10_000, String(compared));
});

test('앱의 지원마다 태그가 있고, 쓰는 태그는 모두 목록에 있다', () => {
  const ids = [...catalog.youth.map((s) => `a${s.id}`), ...catalog.extra.map((s) => `x${s.id}`), ...catalog.senior.map((s) => `s${s.id}`)];
  assert.deepEqual(ids.filter((id) => !table.tags[id]), []);
  for (const [id, own] of Object.entries(table.tags)) assert.deepEqual(own.filter((tag) => !(tag in tags)), [], id);
  for (const id of Object.keys(table.tags)) if (id[0] === 'b') assert.ok(table.who[id], id);
  assert.deepEqual(situations.filter((tag) => !(tag in tags)), []);
});

test('같은 지원을 두 번 보여주지 않는다', () => {
  const own = new Set(ownPolicies.map(({ id }) => id));
  assert.equal(own.size, 19);
  for (const [id, app] of Object.entries(table.same)) assert.ok(!own.has(id) && table.tags[app], id);
  const ids = ask({ age: 27, district: '북구' }, DAYS[2]).map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
});

test('특별한 상황의 지원은 그 상황을 말했을 때만 나온다', () => {
  const ids = (conditions) => ask(conditions, DAYS[2]).map(({ id }) => id);
  const user = { age: 27, district: '북구' };
  assert.ok(!ids({ ...user, tags: ['전세'] }).includes('x165'));
  assert.ok(ids({ ...user, tags: ['전세', '결혼·신혼'] }).includes('x165'));
  assert.ok(ids({ ...user, tags: ['부모님', '건강'] }).every((id) => id[0] === 's'));
  assert.equal(ids({ ...user, tags: ['부모님', '건강'] })[0], 's15');
  assert.equal(search(findPolicies, { tags: ['부모님', '건강'] }, DAYS[2], situations, '어머니 틀니 지원 있나요?').items[0].policy.id, 's22');
  assert.ok(ids(user).every((id) => !'sb'.includes(id[0])));
  assert.ok(ids({ ...user, age: 66, tags: ['건강'] }).includes('s15')); // 앱도 60세부터는 본인의 어르신 지원을 보여준다
  assert.ok(ids({ age: 70, district: '동구', tags: ['부모님'] }).includes('s1'));
});

test('구를 모르면 구마다 다른 가족 지원을 나눠 보여준다', () => {
  const cards = ask({ tags: ['임신·육아'] }, DAYS[2]), at = (id) => cards.filter((p) => p.id === id).map((p) => p.region[0]);
  assert.equal(at('b13').length, 5);
  assert.deepEqual(at('b18'), ['광주 동구']);
  assert.deepEqual(at('b1'), ['광주']);
});

test('8번 웰컴박스의 나이는 정한 대로 챗봇에서 19~39세다', () => {
  const has = (age) => ask({ age, district: '서구', tags: ['생활지원'] }, DAYS[2]).some(({ id }) => id === 'a8');
  assert.deepEqual([has(18), has(19)], [false, true]);
});

test('카드에는 앱과 같은 확인할 것, 대출 안내, 접수 상태를 함께 보낸다', () => {
  const card = (id, conditions) => toItem({ policy: ask(conditions, DAYS[2]).find((p) => p.id === id), onlyFor: null });
  const loan = card('a2', { age: 27, district: '북구', tags: ['전세'] });
  assert.ok(loan.asks.length && loan.notes.join(' ').includes('갚아야 하는 대출'));
  assert.equal(card('x111', { age: 27, tags: ['창업'] }).status, '아직 열리지 않았어요');
  assert.ok(ownPolicies.every((policy) => toItem({ policy, onlyFor: null }).notes[0].includes('챗봇에만')));
  for (const p of ask({ tags: Object.keys(tags).filter((t) => t !== '부모님') }, DAYS[2])) {
    const item = toItem({ policy: p, onlyFor: null });
    assert.ok(item.fields.every(({ value }) => typeof value === 'string' && value && !/null|undefined/.test(value)), p.id);
  }
});
