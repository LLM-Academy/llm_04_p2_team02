// 선택 사항: 결과를 바꾸는 것만 묻는지, 교육과 수당의 제한, 생년월일, 예시 인물, 저장하지 않는 답.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleAnswers } from '../public/sample.js';
import { Answers } from '../public/rules/answers.js';
import { ageOn, bornLines, bornYears, changeBirth } from '../public/rules/birth.js';
import { answerText, detailGroups, detailNames, moreQuestions, tally } from '../public/rules/detail.js';
import { Result } from '../public/rules/result.js';
import { aiRequest } from '../public/rules/review.js';
import { FLOW, SEGMENTS, STEPS, firstMissing } from '../public/rules/steps.js';
import { catalog, day } from './helpers.js';

const today = day(2027, 1, 1, 10);
const person = (pick, { age = 27, family = [], more, gu = '북구' } = {}) =>
  new Answers({ age, family, more, noFamily: !family.length, pick: { sex: 'na', live: 'yes', gu, ...pick } });
const worker = (more) => person({ job: 'work', workSame: 'yes' }, { more });
const seeker = (more, age) => person({ job: 'none', now: 'seek' }, { more, age });
const student = (more) => person({ job: 'none', now: 'student' }, { age: 22, more });
const set = (...values) => new Set(values);
const keys = (a, now = today) => detailGroups(a, catalog, now).flatMap((g) => g.questions.map((q) => q.key));
const result = (a) => new Result(a, catalog, today);

test('선택 사항은 필수가 아니고, 안내문이 있고, 건너뛸 수 있다', () => {
  const a = worker();
  assert.equal(firstMissing(a), null);
  assert.match(STEPS.detail.subtitle, /좀 더 자세하게 알 수 있습니다/);
  assert.equal(STEPS.detail.button(a), '건너뛰고 바로 보기');
  a.choose('company', 'sme');
  assert.equal(STEPS.detail.button(a), '다음');
  assert.deepEqual(detailNames(a), ['회사와 소득']);
  assert.deepEqual(SEGMENTS.flatMap((s) => s.steps), FLOW.slice(1));
  assert.deepEqual(SEGMENTS.filter((s) => s.optional).map((s) => s.name), ['선택 사항']);
});

test('그 사람의 결과를 바꾸는 것만 묻는다', () => {
  assert.deepEqual(keys(worker()), ['company', 'income', 'train', 'trained', 'study', 'rent', 'house', 'deposit', 'head', 'people', 'premium', 'extra']);
  assert.ok(!keys(seeker()).includes('company') && !keys(seeker()).includes('income'));
  const parents = person({ job: 'none', now: 'seek', parentSame: 'yes' }, { family: ['parent'], age: 39 });
  assert.ok(keys(parents).includes('parentAge'));
  // 접수가 끝난 지원에만 쓰는 질문은 묻지 않는다
  for (const key of ['tenure', 'wage', 'hours', 'kosaf', 'history']) assert.ok(!keys(worker()).includes(key), key);
});

test('답을 골라도 질문이 사라지지 않는다', () => {
  const before = keys(worker()), a = worker({ deposit: set('30000:'), head: set('no'), train: set('other') });
  for (const [key, value] of [['company', 'big'], ['income', '7500-99999'], ['house', 'yes']]) a.choose(key, value);
  assert.deepEqual(keys(a), before);
});

test('답하면 확인할 것이 줄고, 어려운 것은 빠진다', () => {
  const a = worker({ deposit: set(':30000'), head: set('yes') }), before = tally(result(worker()));
  for (const [key, value] of [['company', 'sme'], ['income', '0-3600'], ['house', 'no']]) a.choose(key, value);
  const after = tally(result(a));
  assert.equal(after.total, before.total);
  assert.ok(after.ok > before.ok && after.asks < before.asks, JSON.stringify([before, after]));
  assert.equal(result(worker({ deposit: set('30000:') })).find('a6').hard, '보증금이 3억 원을 넘어요.');
});

test('국민내일배움카드: 졸업까지 2년 이상 남은 학생과 다른 훈련비를 받는 사람은 제외, 비슷한 교육은 다시 못 들음', () => {
  const card = (more) => result(student(more)).find('a20'), ask = '졸업까지 2년 넘게 남은 대학생은 제외됩니다.';
  assert.ok(card().ask.includes(ask));
  assert.match(card({ study: set('univ') }).hard, /2년 이상 남은/);
  assert.match(card({ train: set('other') }).hard, /훈련비를 받는 동안/);
  for (const v of ['soon', 'last']) assert.deepEqual([card({ study: set(v) }).hard, card({ study: set(v) }).ask.includes(ask)], ['', false], v);
  const seen = result(seeker({ trained: set('card') })).find('a20');
  assert.deepEqual([seen.hard, seen.verdict], ['', 'check']);
  assert.match(seen.ask.join(), /비슷한 과정은 다시 신청할 수 없습니다/);
});

test('국민취업지원제도: 재학과 수강, 받는 중인 수당은 어려움, 끝난 지 6개월 안이면 Ⅱ유형을 확인', () => {
  const plan = (more) => result(seeker(more)).find('a21');
  assert.deepEqual([plan().hard, plan({ study: set('none'), past: set('none') }).hard], ['', '']);
  for (const v of ['univ', 'soon', 'exam']) assert.notEqual(plan({ study: set(v) }).hard, '', v);
  for (const v of ['doleNow', 'payNow', 'workNow']) assert.notEqual(plan({ past: set(v) }).hard, '', v);
  assert.equal(plan({ study: set('last') }).hard, '');
  for (const v of ['dole6', 'pay6', 'work6']) {
    assert.equal(plan({ past: set(v) }).hard, '', v);
    assert.match(plan({ past: set(v) }).ask.join(), /Ⅱ유형/, v);
  }
  // 그 지원이 없는 사람에게는 그 칸을 묻지 않는다
  assert.ok(!keys(worker()).includes('past') && keys(seeker()).includes('past'));
});

test('기준 숫자로 칸을 나눈다', () => {
  const byId = (...list) => moreQuestions(catalog.youth.filter((s) => list.includes(s.id)));
  const texts = (list, key) => byId(...list).find((q) => q.key === key).options.map(([, t]) => t);
  assert.deepEqual(texts([1, 2], 'deposit'), ['2억 5천만 원 이하', '2억 5천만 원 넘고 3억 원 이하', '3억 원 넘음']);
  assert.deepEqual(texts([13, 27], 'tenure'), ['3개월 안 됨', '3개월 이상 6개월 안 됨', '6개월 이상']);
  assert.deepEqual(texts([13], 'wage'), ['92만 556원보다 적음', '92만 556원 이상 307만 7,086원 이하', '307만 7,086원 넘음']);
  assert.ok(texts([13], 'history').includes('국민취업지원제도'));
  assert.ok(texts([24, 25], 'history').some((t) => t.includes('6개월 지남')));
  assert.equal(byId(27).find((q) => q.key === 'lived').title, '2026년 2월 1일 전부터 남구에 살았나요?');
});

test('"없어요"는 다른 것과 함께 고르지 않고, 다시 누르면 풀린다', () => {
  const a = seeker();
  a.toggleMore('past', 'pay6', true);
  a.toggleMore('past', 'dole6', true);
  assert.deepEqual([...a.more.past], ['pay6', 'dole6']);
  assert.equal(answerText(a, detailGroups(a, catalog, today).flatMap((g) => g.questions).find((q) => q.key === 'past')), '받은 수당·일자리 실업급여가 끝난 지 6개월이 안 됐어요 외 1개');
  a.toggleMore('past', 'none', true);
  assert.deepEqual([...a.more.past], ['none']);
  a.toggleMore('past', 'none', true);
  assert.deepEqual(a.more, {});
  a.toggleMore('deposit', ':30000');
  a.toggleMore('deposit', '30000:');
  assert.deepEqual([...a.more.deposit], ['30000:']);
});

test('생년월일과 민감한 답은 저장하거나 보내지 않는다', () => {
  const a = seeker({ past: set('doleNow'), deposit: set(':30000') });
  a.birth = { year: 1999, month: 5, day: 3 };
  a.toggleExtra('disability');
  assert.doesNotMatch(JSON.stringify(a), /birth|1999|doleNow|deposit|30000|disability|sample/);
  assert.doesNotMatch(JSON.stringify(aiRequest(result(a))), /1999|doleNow|실업급여|장애/);
});

test('같은 만 나이라도 생일이 지났는지에 따라 태어난 해가 둘이다', () => {
  const born = { year: 1999, month: 5, day: 3 };
  assert.deepEqual([ageOn(born, day(2027, 5, 2)), ageOn(born, day(2027, 5, 3))], [27, 28]);
  assert.deepEqual(bornYears(27, today), { passed: 2000, before: 1999 });
  assert.deepEqual(bornYears(27, day(2026, 12, 31)), { passed: 1999, before: null });
  assert.deepEqual(bornLines(27, null, today).map(([y]) => y), ['2000년생', '1999년생']);
  assert.deepEqual(bornLines(27, born, today), [['1999년생', '5월 3일 기준']]);
  assert.deepEqual(bornLines(null, null, today), []);
  assert.equal(changeBirth({ year: 2001, month: 3, day: 31 }, 'month', 2).day, null); // 2월 31일은 없음
  assert.equal(changeBirth({ year: 2000, month: 2, day: 29 }, 'year', 2000).day, 29);
});

test('고용24 예시 인물은 표시가 남고, 성별과 가족만 직접 고르면 된다', () => {
  const a = sampleAnswers(today);
  assert.deepEqual([a.sample, a.age, firstMissing(a)], [true, 27, 'sex']);
  a.choose('sex', 'na');
  assert.equal(firstMissing(a), 'family');
  a.setNoFamily(true);
  assert.equal(firstMissing(a), null);
  assert.equal(a.copy().sample, true);
  assert.match(result(a).find('a21').ask.join(), /실업급여 종료 후 6개월/);
});

test('부모님 나이: 65세는 태어난 해를 물어보고, 65세 전에도 되는 지원을 보여주고, 모르면 맞다고 하지 않는다', () => {
  const parents = (parentAge, now = today) => {
    const a = person({ job: 'none', now: 'seek', parentSame: 'yes' }, { family: ['parent'], age: 39 });
    a.parentAge = parentAge;
    return new Result(a, catalog, now);
  };
  for (const id of ['c17', 'c18']) {
    assert.ok(parents(65).find(id).ask.includes('1961년까지 태어났나요?'), id);
    assert.ok(parents(66).find(id).yes.includes('1961년까지 태어난 사람에 들어갑니다.'), id);
    assert.equal(parents(64).find(id), null, id);
    assert.ok(parents(65, day(2026, 12, 30)).find(id).yes.length, id);
  }
  assert.ok(parents(56).find('c6').yes.includes('만 55세 이상입니다.')); // 주택연금
  assert.ok(parents(62).find('c15') && !parents(62).find('c1')); // 치매 검진은 60세, 기초연금은 65세부터
  const unknown = parents(null).supports.filter((x) => x.id[0] === 'c');
  assert.ok(unknown.every((x) => !x.yes.some((t) => /^만 |년까지 태어난/.test(t))));
  assert.ok(parents(null).find('c1').ask.includes('만 65세가 넘으셨나요?') && parents(null).find('c17').ask.includes('1961년까지 태어나셨나요?'));
});

test('만 65세라고 적으면 생일이 지났는지 다시 묻지 않는다', () => {
  const a = person({ job: 'none', now: 'seek', parentSame: 'yes' }, { family: ['parent'], age: 39 });
  a.parentAge = 65;
  assert.ok(result(a).supports.every((x) => !x.ask.some((t) => t.includes('생일이 지났나요'))));
  assert.ok(result(a).find('c24').yes.includes('만 65세 이상입니다.'));
});
