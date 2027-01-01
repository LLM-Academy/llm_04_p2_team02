// "더 고르기"의 묶음과 접수 기간, 저장하지 않는 답. (app/test/extra_test.dart에서 규칙 부분을 옮김)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, tagsOf } from '../public/rules/answers.js';
import { EXTRA_GROUPS, extraChoices } from '../public/rules/extra.js';
import { Result } from '../public/rules/result.js';
import { catalog, day, ids } from './helpers.js';

const today = day(2026, 12, 30);
const person = ({ gu = '북구', age = 27, extra = [], family = [] } = {}) => new Answers({
  age, extra, family, noFamily: !family.length, pick: { sex: 'na', live: 'yes', gu, job: 'work', workSame: 'yes' },
});
const extras = (options, now = today) => new Result(person(options), catalog, now).supports.filter((x) => x.field === 'extra');
const sorted = (list) => ids(list).sort();

test('묶음마다 혜택의 건수', () => {
  const count = Object.fromEntries(Object.keys(EXTRA_GROUPS).map((g) => [g, catalog.extra.filter((s) => s.group === g).length]));
  assert.deepEqual(count, { marry: 10, multi: 4, school: 14, army: 7, caring: 3, disability: 13, fraud: 9, mind: 8, startup: 16, farm: 3 });
});

test('고르지 않으면 아무것도 더하지 않고, 고른 묶음만 더한다', () => {
  assert.deepEqual(extras(), []);
  assert.deepEqual(sorted(extras({ extra: ['marry'] })), Array.from({ length: 10 }, (_, i) => `x${163 + i}`));
  assert.deepEqual(new Set(extras({ extra: ['army', 'farm'] }).map((x) => x.group)), new Set(['군 복무', '농어촌']));
  assert.ok(!new Result(person(), catalog, today).others.includes('extra'));
});

test('대상인지 가리지 않고 모두 확인이 필요하다고 한다', () => {
  for (const x of extras({ extra: Object.keys(EXTRA_GROUPS) })) {
    assert.deepEqual([x.verdict, x.ask.length > 0, x.note.includes('일에 ')], ['check', true, false], x.name);
    assert.doesNotMatch([...x.yes, ...x.ask, x.get].join(), /받을 수 있/, x.name);
  }
});

test('이미 아는 것과 어긋나는 다른 구와 나이만 뺀다', () => {
  assert.deepEqual(sorted(extras({ extra: ['farm'] })), ['x218', 'x219']); // 217번은 남구
  assert.deepEqual(sorted(extras({ extra: ['farm'], gu: '남구' })), ['x217', 'x218', 'x219']);
  assert.deepEqual(sorted(extras({ extra: ['caring'], gu: '서구', age: 40 })), ['x181']); // 13~34세와 9~39세는 빠짐
  assert.deepEqual(sorted(extras({ extra: ['caring'], gu: '서구', age: 30 })), ['x180', 'x181', 'x182']);
});

test('예비 부부는 결혼·신혼과 같은 지원을 보고, 같은 것을 두 번 묻지 않는다', () => {
  const wed = person({ family: ['wed'] });
  assert.deepEqual(ids(extras({ family: ['wed'] })), ids(extras({ extra: ['marry'] })));
  assert.ok(tagsOf(wed).includes('예비 부부') && !extraChoices(wed).includes('marry'));
  assert.ok(extraChoices(person()).includes('marry'));
});

test('다문화 가족인지와 고른 묶음은 저장하지 않는다', () => {
  const a = person({ family: ['multi'], extra: ['fraud', 'disability'] });
  assert.equal(extras({ family: ['multi'] }).length, 4);
  assert.doesNotMatch(tagsOf(a).join(), /다문화/);
  const text = JSON.stringify(a), again = Answers.fromJSON(JSON.parse(text));
  assert.doesNotMatch(text, /multi|fraud|disability/);
  assert.deepEqual([again.family, again.noFamily, again.extra.size], [[], true, 0]);
});

test('접수 기간이 적힌 것은 날짜에 맞춰 열리고 닫힌다', () => {
  const at = (id, now, group) => extras({ extra: [group] }, now).find((x) => x.id === `x${id}`);
  const state = (...where) => [at(...where).open, at(...where).soon];
  assert.deepEqual(state(204, today, 'school'), [false, true]); // 남도학숙 1/4~1/18
  assert.deepEqual(state(204, day(2027, 1, 4), 'school'), [true, false]);
  assert.deepEqual(at(204, day(2027, 1, 18), 'school').endsOn, day(2027, 1, 18));
  assert.deepEqual(state(204, day(2027, 1, 19), 'school'), [false, false]);
  const days = [day(2027, 1, 7), day(2027, 1, 8), day(2027, 2, 2), day(2027, 3, 17)];
  assert.deepEqual(days.map((now) => state(196, now, 'school')), [[true, false], [false, true], [true, false], [false, false]]);
});

test('예정은 건수에 넣지 않고 묶음 안에서 보여주고, 끝난 것은 마감으로 간다', () => {
  const r = new Result(person({ extra: ['startup'] }), catalog, today);
  assert.ok(r.now.every((x) => !x.soon));
  assert.deepEqual(new Set(r.inField('extra').map((x) => x.soon)), new Set([true, false]));
  assert.ok(r.inField('extra').filter((x) => x.soon).every((x) => x.mark === '예정'));
  assert.ok(ids(r.closed).includes('x118') && r.closed.every((x) => !x.soon));
  assert.ok(['x115', 'x117'].every((id) => ids(r.loansOf('extra')).includes(id))); // 대출은 따로
  assert.equal(r.rank.reduce((n, x) => n + x.percent, 0), 100);
});

test('내 계획에 담은 것은 묶음을 고르지 않았어도 남는다', () => {
  const r = new Result(person(), catalog, today, { keep: ['x183'] });
  assert.deepEqual(ids(r.supports.filter((x) => x.field === 'extra')), ['x183']);
});
