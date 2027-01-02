// "몇 가지 더"의 답으로 맞음과 어려움을 가르는지. (app/test/more_test.dart에서 판정 부분을 옮김)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { NONE, UNKNOWN } from '../public/rules/more.js';
import { Result } from '../public/rules/result.js';
import { catalog, day, ids } from './helpers.js';

const today = day(2026, 12, 29);
const worker = (gu) => new Answers({ age: 28, noFamily: true, pick: { sex: 'na', live: 'yes', gu, job: 'work', workSame: 'yes', company: 'sme', income: '0-3600' } });
const picks = (more) => Object.fromEntries(Object.entries(more).map(([key, value]) => [key, new Set([value].flat())]));
const run = (a, more = {}, from = catalog) => new Result(a, from, today, { more: picks(more) });
const hard = (a, id, more) => run(a, more).find(id).hard;

test('보증금: 1번 2억 5천만 원, 2번과 6번 3억 원', () => {
  const a = worker('북구');
  assert.equal(hard(a, 'a1', { deposit: ':25000' }), '');
  assert.equal(hard(a, 'a1', { deposit: '25000:30000' }), '보증금이 2억 5천만 원을 넘어요.');
  assert.equal(hard(a, 'a2', { deposit: '25000:30000', head: 'yes' }), '');
  assert.equal(hard(a, 'a2', { deposit: '30000:', head: 'yes' }), '보증금이 3억 원을 넘어요.');
  assert.equal(hard(a, 'a2', { deposit: ':25000', head: 'no' }), '세대주이거나 세대주가 될 예정이어야 해요.');
  assert.equal(hard(a, 'a6', { deposit: '30000:' }), '보증금이 3억 원을 넘어요.');
});

test('기준을 확인하지 못한 조건은 맞다고도 어렵다고도 하지 않는다', () => {
  const youth = catalog.youth.map((s) => (s.id === 6 ? { ...s, more: [{ ...s.more[0], unsure: '광주의 기준을 확인하지 못했어요.' }] } : s));
  for (const deposit of [':25000', '30000:']) {
    const x = run(worker('북구'), { deposit }, { ...catalog, youth }).find('a6');
    assert.deepEqual([x.hard, x.ask.includes('보증금이 3억 원 이하인가요?')], ['', true]);
  }
});

test('13번: 3개월, 월급, 참여 이력', () => {
  const a = worker('북구'), fits = { tenure: '3:', wage: '920556:3077086', history: NONE };
  assert.equal(hard(a, 'a13', fits), '');
  assert.equal(hard(a, 'a13', { ...fits, tenure: ':3' }), '지금 회사에 3개월 이상 다녀야 해요.');
  assert.equal(hard(a, 'a13', { ...fits, wage: ':920556' }), '월급이 92만 556원보다 적어요.');
  assert.equal(hard(a, 'a13', { ...fits, wage: '3077086:' }), '월급이 307만 7,086원을 넘어요.');
  for (const history of ['emergency', 'asset', 'workexp', 'kua+kuaOld']) assert.notEqual(hard(a, 'a13', { ...fits, history }), '', history);
  assert.equal(hard(a, 'a13', { ...fits, history: ['emergency', 'workexp'] }), '비상금통장 이력이 있어서 어려워요.');
  assert.equal(hard(a, 'a13', { ...fits, history: UNKNOWN }), '');
});

test('16번 학자금 대출, 18번 정규직이면서 5명 이상', () => {
  const a = worker('북구');
  assert.deepEqual(['yes', 'no', UNKNOWN].map((kosaf) => hard(a, 'a16', { kosaf }) !== ''), [false, true, false]);
  assert.equal(hard(a, 'a18', { regular: 'no', size: '5:' }), '정규직이어야 해요.');
  assert.equal(hard(a, 'a18', { regular: 'yes', size: ':5' }), '직원이 5명 이상인 회사여야 해요.');
  // 둘 중 하나만 알면 확인할 것이 남고, 둘 다 맞으면 지워짐
  const ask = '5인 이상 광주 중소기업의 정규직인가요?';
  assert.ok(run(a, { regular: 'yes' }).find('a18').ask.includes(ask));
  assert.ok(!run(a, { regular: 'yes', size: '5:' }).find('a18').ask.includes(ask));
});

test('24번과 25번의 참여 이력. 국민취업지원제도는 끝난 지 6개월이 지나면 괜찮다', () => {
  const both = (history) => ['a24', 'a25'].map((id) => hard(EXAMPLES[2].make(), id, { history }) !== '');
  assert.deepEqual(both(NONE), [false, false]);
  assert.deepEqual(both('workexp'), [true, true]);
  for (const history of ['pass13', 'seekpay', 'kua', 'dole']) assert.deepEqual(both(history), [true, false], history);
  assert.deepEqual(both('kuaOld'), [false, false]);
});

test('27번 남구 거주·6개월·40시간, 30번 28시간', () => {
  const a = worker('남구'), fits = { lived: 'yes', tenure: '6:', hours: '40:' };
  assert.equal(hard(a, 'a27', fits), '');
  assert.equal(hard(a, 'a27', { ...fits, lived: 'no' }), '2026년 2월 1일 전부터 남구에 살았어야 해요.');
  assert.equal(hard(a, 'a27', { ...fits, tenure: '3:6' }), '지금 회사에 6개월 이상 다녀야 해요.');
  assert.equal(hard(a, 'a27', { ...fits, hours: ':40' }), '일주일에 40시간 이상 일해야 해요.');
  assert.equal(hard(worker('광산구'), 'a30', { hours: ':28' }), '일주일에 28시간 이상 일해야 해요.');
  assert.ok(run(worker('광산구'), { hours: '28:' }).find('a30').ask.includes('부모와 따로 사나요?')); // 묻지 않은 것은 남김
});

test('어려움으로 나온 지원은 지금 살펴볼 지원과 대출에서 빼고, 상세에서는 찾을 수 있다', () => {
  const youth = catalog.youth.map((s) => (s.id === 13 ? { ...s, state: 'open', field: 'money' } : s)), opened = { ...catalog, youth };
  const before = run(worker('북구'), {}, opened), after = run(worker('북구'), { tenure: ':3', deposit: '30000:', head: 'yes' }, opened);
  assert.ok(ids(before.now).includes('a13') && ids(before.loansOf('home')).includes('a2'));
  assert.equal(after.now.length, before.now.length - 2); // 13번과 6번
  assert.ok(!ids(after.now).includes('a13') && !ids(after.now).includes('a6') && !ids(after.loansOf('home')).includes('a2'));
  assert.notEqual(after.find('a13').hard, '');
});

test('답하지 않으면 어려움이 없다', () => {
  for (const { make } of EXAMPLES) assert.ok(run(make()).supports.every((x) => x.hard === ''));
});
