// 부모님과 따로 사는지, 가족 수와 월 소득. (app/test/household_test.dart에서 규칙 부분을 옮김)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { householdNeed, incomeBands, incomeText, medianFor } from '../public/rules/household.js';
import { Result } from '../public/rules/result.js';
import { catalog, day } from './helpers.js';

const today = day(2026, 12, 30);
const person = (gu, { age = 28, more = {}, family = [], parentAge = null } = {}) => new Answers({
  age, parentAge, family, noFamily: !family.length,
  pick: { sex: 'na', live: 'yes', gu, job: 'work', workSame: 'yes', company: 'sme', income: '0-3600', ...more },
});
const find = (a, id, now = today, options) => new Result(a, catalog, now, options).find(id);
const money = (monthly, people = '1') => ({ people, monthly });
const ASK_150 = '가구 소득이 중위소득 150% 이하인가요?';

test('기준 중위소득은 보건복지부 발표 금액이고, 해가 바뀌면 새 금액을 쓴다', () => {
  assert.deepEqual(medianFor(catalog, day(2026, 12, 31)), [2564238, 4199292, 5359036, 6494738, 7556719, 8555952, 9515150]);
  assert.deepEqual(medianFor(catalog, day(2027, 1, 1)), [2736042, 4480645, 5718091, 6929885, 8063019, 9129201, 10152665]);
  assert.equal(medianFor(catalog, day(2030, 1, 1))[0], 2736042); // 새 금액이 없으면 가장 최근 것
});

test('가족 수마다 남은 지원의 기준으로 칸을 나눈다', () => {
  const median = medianFor(catalog, today);
  assert.deepEqual(incomeBands(median, 1, [50, 60, 150, 200]).map(([, text]) => text), ['128만 원 이하', '153만 원 이하', '384만 원 이하', '512만 원 이하', '512만 원 넘음', '모름']);
  assert.deepEqual(incomeBands(median, 4, [150])[0], [':9740000', '974만 원 이하']);
  assert.deepEqual(['1530000:3840000', '5120000:', 'unknown'].map(incomeText), ['월 384만 원 이하', '월 512만 원 넘음', null]);
});

test('중위소득 150%: 안이면 맞는 조건, 넘으면 어려움, 모르면 확인할 것', () => {
  const ok = find(person('북구', { more: money('1530000:3840000') }), 'a18');
  assert.ok(ok.yes.includes('가구 소득이 중위소득 150% 이하로 보입니다.') && !ok.ask.includes(ASK_150));
  assert.equal(find(person('북구', { more: money('3840000:5120000') }), 'a18').hard, '가구 소득이 중위소득 150%를 넘어 보여요.');
  for (const more of [{}, money('unknown'), { people: '1' }]) {
    const x = find(person('북구', { more }), 'a18');
    assert.deepEqual([x.hard, x.ask.includes(ASK_150)], ['', true]);
  }
});

test('재산과 공제까지 셈하는 지원은 넘어 보여도 어려움이라고 하지 않는다', () => {
  for (const id of ['a5', 'a14']) {
    const x = find(person('북구', { more: money('5120000:') }), id);
    assert.equal(x.hard, '', id);
    assert.match(x.ask.join(), /넘어 보입니다\. 공고의 계산법으로는 다를 수 있으니 확인하세요\./, id);
  }
});

test('6명 이상은 가족이 더 많을 수 있어 넘는다고 하지 않는다', () => {
  assert.equal(find(person('북구', { more: money('17110000:', '6') }), 'a18').hard, '');
  assert.match(find(person('북구', { more: money(':12830000', '6') }), 'a18').yes.join(), /150% 이하로 보입니다/);
});

test('해가 바뀌어 기준이 오르면 예전 칸으로는 단정하지 않는다', () => {
  const a = person('북구', { more: money('3840000:5120000') }); // 2026년에 1인 150%를 넘던 칸
  assert.ok(find(a, 'a18').hard);
  const next = find(a, 'a18', day(2027, 1, 4)); // 2027년 기준은 410만 원
  assert.deepEqual([next.hard, next.ask.includes(ASK_150)], ['', true]);
});

test('아이돌봄서비스 250%', () => {
  const parent = (more) => {
    const a = EXAMPLES[1].make();
    Object.assign(a.pick, more);
    return find(a, 'b8');
  };
  assert.ok(parent(money(':13390000', '3')).yes.includes('가구 소득이 중위소득 250% 이하로 보입니다.'));
  assert.match(parent(money('13390000:', '3')).ask.join(), /이용료를 모두 내야 할 수 있으니/);
  assert.ok(parent({}).ask.includes('가구 소득이 중위소득 250% 이하인가요?'));
});

test('부모님과 따로 사는지: 5번과 30번', () => {
  const ask5 = '부모와 따로 살고 있나요?';
  assert.ok(!find(person('북구', { more: { apart: 'yes' } }), 'a5').ask.includes(ask5));
  assert.equal(find(person('북구', { more: { apart: 'no' } }), 'a5').hard, '부모님과 따로 살아야 해요.');
  assert.ok(find(person('북구'), 'a5').ask.includes(ask5));
  // 30번은 글 하나에 조건이 둘이라, 답한 것만 지우고 남은 것을 적음
  const gwangsan = person('광산구', { more: { apart: 'yes' } });
  assert.ok(find(gwangsan, 'a30').ask.includes('주 28시간 이상 일하나요?'));
  const both = find(gwangsan, 'a30', today, { more: { hours: new Set(['28:']) } }).ask;
  assert.ok(!both.some((t) => t.includes('28시간') || t.includes('따로')));
});

test('부모님을 모신다고 골랐으면 다시 묻지 않고 그 답을 쓴다', () => {
  const living = (parentSame) => person('북구', { family: ['parent'], parentAge: 70, more: { parentSame, parentGu: '남구' } });
  assert.equal(householdNeed(new Result(living('yes'), catalog, today)).apart, false);
  assert.equal(find(living('yes'), 'a5').hard, '부모님과 따로 살아야 해요.');
  assert.ok(find(living('no'), 'a5').yes.includes('부모님과 따로 삽니다.'));
});

test('필요한 사람에게만 묻는다', () => {
  const need = (a) => householdNeed(new Result(a, catalog, today));
  assert.deepEqual(need(EXAMPLES[0].make()), { apart: true, percents: [50, 60, 150, 200] });
  assert.deepEqual(need(person('북구', { age: 45 })), { apart: false, percents: [] });
});
