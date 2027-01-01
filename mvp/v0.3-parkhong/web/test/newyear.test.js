// v0.3에서 고친 것: 해가 바뀐 뒤의 접수 상태, 지나간 행사, 나이, 확정하는 말
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { EXTRA_GROUPS } from '../public/rules/extra.js';
import { Result } from '../public/rules/result.js';
import { catalog, day, ids } from './helpers.js';

const person = ({ age = 27, gu = '북구', job = 'seek', extra = [] } = {}) =>
  new Answers({ age, extra, noFamily: true, pick: { sex: 'na', live: 'yes', gu, job, workSame: 'yes' } });
const every = Object.keys(EXTRA_GROUPS);
const UNSURE = { 남구: ['x124'], 서구: ['x182'], 광산구: ['x236'], 북구: ['x168', 'x171', 'x181', 'x218', 'x227'] };

test('2026년 안내만 있는 지원은 2027년부터 접수 중으로 세지 않고, 고른 묶음에 남겨 확인하라고 한다', () => {
  for (const [gu, list] of Object.entries(UNSURE)) {
    const a = person({ gu, extra: every }), before = new Result(a, catalog, day(2026, 12, 31)), after = new Result(a, catalog, day(2027, 1, 1));
    for (const id of list) {
      assert.ok(ids(before.now).includes(id), `${id} 12/31`);
      assert.ok(!ids(after.now).includes(id) && !ids(after.closed).includes(id), `${id} 1/1`);
      assert.ok(ids(after.inField('extra')).includes(id), `${id} 묶음`);
      assert.deepEqual([after.find(id).mark, after.find(id).closedText], ['접수 확인', '접수 중인지 확인 필요']);
    }
  }
  const loan = new Result(person({ extra: every }), catalog, day(2027, 1, 1));
  assert.ok(ids(loan.loansOf('extra')).includes('x117') && !loan.find('x117').open && !ids(loan.closed).includes('x117'));
});

test('행사는 마지막 날까지만 보여주고, 하나도 없으면 문화 분야를 뺀다', () => {
  const at = (...d) => new Result(person(), catalog, day(...d)), shown = (...d) => ids(at(...d).culture);
  assert.ok(catalog.events.every((e) => e.end));
  assert.equal(shown(2027, 1, 14).length, 8);
  assert.ok(shown(2027, 1, 14).includes('e5') && !shown(2027, 1, 15).includes('e5'));
  assert.deepEqual(shown(2027, 2, 28), ['e4']);
  const march = at(2027, 3, 1);
  assert.deepEqual(march.culture, []);
  assert.ok(march.rank.length > 0 && march.rank.every((x) => x.field !== 'culture'));
  assert.equal(march.rank.reduce((n, x) => n + x.percent, 0), 100);
});

test('보증료 지원은 19세부터 보여준다', () => {
  const has = (age) => new Result(person({ age, job: 'student' }), catalog, day(2027, 1, 1)).find('a6') !== null;
  assert.deepEqual([16, 18, 19, 45].map(has), [false, false, true, true]);
});

test('맞는 조건에 받을 수 있다고 확정하는 말을 쓰지 않는다', () => {
  const people = [...EXAMPLES.map(({ make }) => make()), ...['work', 'seek', 'student', 'self'].map((job) => person({ job }))];
  for (const a of people) for (const x of new Result(a, catalog, day(2027, 1, 1)).supports) assert.doesNotMatch(x.yes.join(), /받을 수 있/, x.name);
});
