// 함께 받을 수 없는 지원: 자료에 적힌 짝만 쓰는지, 비교할 둘을 바르게 고르는지. (app/test/compare_test.dart의 규칙 부분을 옮김)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers } from '../public/rules/answers.js';
import { conflictsOf } from '../public/rules/list.js';
import { comparePair } from '../public/rules/plan.js';
import { Result } from '../public/rules/result.js';
import { reviewByRules } from '../public/rules/review.js';
import { catalog, day, ids, readData } from './helpers.js';

const seeker = (values) => new Result(new Answers({ age: 28, noFamily: true, pick: { sex: 'na', live: 'yes', gu: '북구', job: 'none', now: 'seek' }, ...values }), catalog, day(2026, 12, 31));
const pairIds = (pairs) => pairs.map((p) => ids(p).join(' '));
const conflictsIn = (name) => new Set(readData(name).filter((s) => s.conflict != null).map((s) => [s.id, s.conflict].sort((a, b) => a - b).join('-')));

test('겹치는 짝은 자료에 적힌 다섯 쌍뿐이다', () => {
  assert.deepEqual(conflictsIn('youth'), new Set(['1-2', '13-18', '21-24', '24-25']));
  assert.deepEqual(conflictsIn('extra'), new Set(['902-903']));
});

test('지금 접수하는 것을 앞에 둔다', () => {
  const r = seeker();
  for (const pair of [['a21', 'a24'], ['a24', 'a21']]) {
    assert.deepEqual(comparePair(r, ...pair).map((x) => [x.id, x.open]), [['a21', true], ['a24', false]]);
  }
});

test('목록에 없는 지원이나 함께 받을 수 있는 짝은 비교하지 않는다', () => {
  const r = seeker();
  assert.equal(comparePair(r, 'a21', 'a999'), null);
  assert.equal(comparePair(r, 'a21', undefined), null);
  assert.equal(comparePair(r, 'a20', 'a21'), null);
});

test('겹치는 것이 둘이면 둘 다, 없으면 아무것도 알리지 않는다', () => {
  const r = seeker(), others = (id) => ids(conflictsOf(r.find(id), r)).sort();
  assert.deepEqual(others('a24'), ['a21', 'a25']);
  assert.deepEqual(others('a20'), []);
});

test('추천 결과의 "조심할 것"에는 접수 중인 것이 낀 짝만 나온다', () => {
  assert.deepEqual(pairIds(reviewByRules(seeker()).clashes), ['a21 a24']);
  assert.ok(pairIds(reviewByRules(seeker({ extra: ['multi'], family: ['multi'], noFamily: false })).clashes).includes('x902 x903'));
});
