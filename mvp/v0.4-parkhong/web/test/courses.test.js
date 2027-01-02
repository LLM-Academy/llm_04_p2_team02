// 듣고 있거나 들었던 교육과 그 종류로, 신청해 볼 만한 교육만 남기는 것.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleAnswers } from '../public/sample.js';
import { Answers } from '../public/rules/answers.js';
import { coursesOf } from '../public/rules/courses.js';
import { detailGroups } from '../public/rules/detail.js';
import { Result } from '../public/rules/result.js';
import { aiRequest } from '../public/rules/review.js';
import { firstMissing } from '../public/rules/steps.js';
import { catalog, day } from './helpers.js';

const today = day(2027, 1, 1, 10);
const person = (more = {}, pick = {}, age = 27) => new Answers({
  age, noFamily: true, pick: { sex: 'na', live: 'yes', gu: '북구', job: 'none', now: 'seek', ...pick },
  more: Object.fromEntries(Object.entries(more).map(([key, values]) => [key, new Set([values].flat())])),
});
const list = (a, now = today) => coursesOf(new Result(a, catalog, now));
const ids = (a) => list(a).fit.map((c) => c.id).sort();
const hard = (a) => list(a).hard.map((c) => c.id).sort();
const find = (a, id, now) => [...list(a, now).fit, ...list(a, now).hard].find((c) => c.id === id);

test('답하지 않으면 모두 보여주고, 무엇을 확인할지 적는다', () => {
  assert.equal(firstMissing(person()), null); // 교육 질문은 꼭 답하지 않아도 된다
  assert.deepEqual(ids(person()), ['card', 'kdt', 'knda', 'online']);
  assert.match(find(person(), 'knda').ask.join(), /다른 교육을 듣고 있지 않나요/);
  const none = person({ train: 'none', trained: 'none' });
  assert.deepEqual(['knda', 'kdt', 'card', 'online'].map((id) => find(none, id).verdict), ['ok', 'ok', 'ok', 'ok']);
});

test('지금 듣는 교육의 종류에 따라 거른다', () => {
  assert.deepEqual(hard(person({ train: 'knda' })), ['knda']);
  assert.deepEqual(hard(person({ train: 'kdt' })), ['kdt', 'knda']);
  assert.deepEqual(hard(person({ train: 'card' })), ['knda']);
  assert.deepEqual(hard(person({ train: 'other' })), ['card', 'kdt', 'knda']); // 다른 부처나 지자체의 훈련비를 받는 동안은 내일배움카드도 제외
  assert.deepEqual(hard(person({ train: 'self' })), []);
  assert.deepEqual(hard(person({ train: 'unsure' })), []);
  assert.equal(find(person({ train: 'unsure' }), 'knda').verdict, 'check');
});

test('들었던 교육: K-디지털 트레이닝은 1번, K-뉴딜 아카데미는 한 해 2번까지', () => {
  assert.deepEqual(hard(person({ trained: 'kdt' })), ['kdt']);
  assert.deepEqual(hard(person({ trained: 'knda' })), []);
  assert.match(find(person({ trained: 'knda' }), 'knda').ask.join(), /한 해에 2번까지/);
  assert.deepEqual(hard(person({ trained: 'knda2' })), ['knda']);
  assert.deepEqual(hard(person({ trained: ['card', 'other', 'self'] })), []);
});

test('학생, 나이, 직장인', () => {
  const student = (study) => person(study ? { study } : {}, { now: 'student' }, 22);
  assert.match(find(student(), 'knda').ask.join(), /재학생은 참여할 수 없습니다/);
  assert.deepEqual(hard(student('univ')), ['card', 'kdt', 'knda']);
  assert.deepEqual(hard(student('soon')), ['knda']);
  for (const v of ['last', 'leave']) assert.deepEqual(hard(student(v)), [], v);
  assert.match(find(person({}, {}, 36), 'knda').ask.join(), /최대 39세까지/);
  assert.deepEqual(hard(person({}, {}, 41)), ['knda']);
  assert.match(find(person({}, { job: 'work', workSame: 'yes' }), 'knda').ask.join(), /30시간보다 적게/);
});

test('K-뉴딜 아카데미는 2027년 모집 전이면 예정, 2월부터는 접수 확인', () => {
  assert.equal(find(person(), 'knda').mark, '예정');
  assert.equal(find(person(), 'knda', day(2027, 2, 1)).mark, '접수 확인');
  assert.equal(list(person()).fit.at(-1).id, 'knda'); // 지금 신청하는 것을 앞에
});

test('일하지 않는 사람에게는 하는 일 화면에서 묻고, 선택 사항에서 다시 묻지 않는다', () => {
  const asked = (a) => detailGroups(a, catalog, today).flatMap((g) => g.questions.map((q) => q.key)).filter((k) => k.startsWith('train'));
  assert.deepEqual(asked(person()), []);
  assert.deepEqual(asked(person({}, { job: 'work', workSame: 'yes' })), ['train', 'trained']);
  assert.deepEqual(asked(Object.assign(sampleAnswers(today), { noFamily: true })), ['train', 'trained']); // 예시 인물은 하는 일 화면을 건너뛴다
});

test('교육 답은 저장하거나 보내지 않고, 일을 바꾸면 지운다. 지원 건수는 그대로다', () => {
  const a = person({ train: 'knda', trained: ['kdt', 'card'] }), r = new Result(a, catalog, today);
  assert.doesNotMatch(JSON.stringify(a), /train|knda|kdt/);
  assert.doesNotMatch(JSON.stringify(aiRequest(r)), /knda|kdt|뉴딜|트레이닝/);
  assert.equal(r.now.length, new Result(person(), catalog, today).now.length);
  a.choose('job', 'work');
  assert.deepEqual(a.more, {});
});
