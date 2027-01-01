// 추천 순서와 지원 목록: 무엇이 어떤 차례로 보이는지.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMPLES, chatLink } from '../public/rules/answers.js';
import { closedOrder, conflictsOf, emptyFields, endingOrder, loanTitle, sectionsOf } from '../public/rules/list.js';
import { Result } from '../public/rules/result.js';
import { ICONS } from '../public/ui/icons.js';
import { FIELDS } from '../public/ui/fields.js';
import { catalog, day, ids } from './helpers.js';

const TODAY = day(2026, 12, 31);
const people = EXAMPLES.map((x) => x.make());
const [jisu, yujin, hyunwoo] = people;
const results = () => people.map((a) => new Result(a, catalog, TODAY));

test('목록은 추천 순서대로이고, 지금 살펴볼 지원이 하나도 빠지지 않는다', () => {
  for (const r of results()) {
    const sections = sectionsOf(r);
    assert.deepEqual(sections.map((s) => s.field).slice(0, r.rank.length), r.rank.map((x) => x.field));
    const shown = sections.filter((s) => s.field !== 'culture').flatMap((s) => ids(s.items));
    assert.equal(new Set(shown).size, shown.length);
    for (const x of r.now) assert.ok(shown.includes(x.id), x.name);
    const loans = sections.flatMap((s) => ids(s.loans));
    assert.deepEqual([...loans].sort(), ids(r.supports.filter((x) => x.aside && !x.hard)).sort());
  }
});

test('채팅에는 나이와 구만 넘긴다', () => {
  for (const a of people) {
    const [path, given] = chatLink(a).split('#');
    assert.equal(path, '/chat/');
    assert.deepEqual(Object.fromEntries(new URLSearchParams(given)), { age: String(a.age), gu: a.gu });
  }
});

test('접수가 끝난 지원과 대출은 살펴볼 지원에 섞이지 않는다', () => {
  for (const r of results()) {
    for (const s of sectionsOf(r)) assert.ok(s.items.every((x) => (x.open || x.soon) && !x.aside), s.field);
    assert.ok(closedOrder(r).every((x) => !x.open));
    assert.equal(closedOrder(r).length, r.closed.length);
  }
});

test('중요하다고 누른 분야가 맨 앞으로 오고, 되돌리면 추천대로 돌아온다', () => {
  const a = yujin.copy(), order = () => new Result(a, catalog, TODAY).rank.map((x) => x.field), before = order();
  a.togglePriority('job', true);
  assert.equal(order()[0], 'job');
  a.togglePriority('culture', true);
  assert.deepEqual([...order().slice(0, 2)].sort(), ['culture', 'job']);
  // 고르는 칸의 차례(recommended)는 누르는 동안 바뀌지 않는다
  assert.deepEqual(new Result(a, catalog, TODAY).recommended.map((x) => x.field), before);
  a.togglePriority('job', false);
  a.togglePriority('culture', false);
  assert.deepEqual([a.priority, order()], [[], before]);
});

test('많으면 넷만 먼저 보이고 나머지 수를 적는다', () => {
  const r = new Result(hyunwoo, catalog, TODAY), senior = sectionsOf(r).find((s) => s.field === 'senior');
  assert.equal(senior.rest, `${senior.items.length - 4}건 · 대출 등 ${senior.loans.length}건`);
  assert.equal(senior.who, '어머니');
  assert.equal(loanTitle(senior.loans), '대출과 주택연금');
  for (const s of results().flatMap(sectionsOf)) if (s.items.length + s.loans.length <= 5) assert.equal(s.rest, '');
});

test('곧 끝나는 지원은 먼저 끝나는 것부터', () => {
  for (const r of results()) {
    const list = endingOrder(r);
    assert.deepEqual(ids(list).sort(), ids(r.ending).sort());
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].endsOn <= list[i].endsOn);
  }
});

test('함께 받을 수 없는 지원은 양쪽에서 모두 보인다', () => {
  let pairs = 0;
  for (const r of results()) {
    for (const x of r.supports) {
      for (const o of conflictsOf(x, r)) {
        pairs += 1;
        assert.ok(conflictsOf(o, r).includes(x), `${x.name} / ${o.name}`);
      }
    }
  }
  assert.ok(pairs > 0);
});

test('보여줄 것이 없는 분야는 목록의 분야와 겹치지 않는다', () => {
  for (const r of results()) {
    const shown = sectionsOf(r).map((s) => s.field);
    for (const f of emptyFields(r)) assert.ok(!shown.includes(f), f);
  }
  assert.ok(emptyFields(new Result(jisu, catalog, TODAY)).includes('move'));
});

test('모든 지원에 아이콘, 분야 이름, 안전하게 열 수 있는 주소가 있다', () => {
  const all = [...catalog.youth, ...catalog.senior, ...catalog.extra, ...catalog.events, ...results().flatMap((r) => r.supports)];
  for (const x of all) {
    assert.ok(ICONS[x.icon], `${x.name}: ${x.icon}`);
    assert.match(x.url, /^https?:\/\//, x.name);
  }
  for (const x of results().flatMap((r) => [...r.supports, ...r.culture])) assert.ok(FIELDS[x.field] || (x.field === '' && !x.open), x.name); // 끝난 지원은 묶을 분야가 없을 수 있다
});
