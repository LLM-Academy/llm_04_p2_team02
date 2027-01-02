// 조건 고르기의 차례와, 답을 바꿀 때 함께 지워지는 답.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { FLOW, STEPS, ageTip, firstMissing } from '../public/rules/steps.js';

const missing = (step, a) => STEPS[step].missing(a);

test('아무것도 고르지 않으면 나이부터 묻고, 예시 인물은 모두 답한 것으로 본다', () => {
  assert.equal(firstMissing(new Answers()), 'me');
  for (const { make, name } of EXAMPLES) assert.equal(firstMissing(make()), null, name);
});

test('고른 답에 따라 이어서 묻는 것이 달라진다', () => {
  const a = new Answers({ age: 27 });
  assert.deepEqual(missing('live', a), ['live']);
  a.choose('live', 'no');
  assert.deepEqual(missing('live', a), ['when']);
  a.choose('live', 'yes');
  assert.deepEqual(missing('live', a), []); // 최근 이사는 안 골라도 됨
  a.choose('job', 'work');
  assert.deepEqual(missing('job', a), ['workSame']);
  a.choose('workSame', 'no');
  assert.deepEqual(missing('job', a), ['workGu']);
  a.choose('job', 'none');
  assert.deepEqual(missing('job', a), ['now']);
});

test('가족마다 필요한 것만 묻는다', () => {
  const a = new Answers({ pick: { live: 'yes', gu: '서구' } });
  assert.deepEqual(missing('family', a), ['family']);
  for (const who of ['parent', 'kid', 'preg']) a.toggleFamily(who, true);
  assert.deepEqual(missing('family', a), ['parentSame', 'kid', 'nth', 'lived', 'weeks']);
  a.choose('since', '1'); // 막 이사했으면 산 기간은 묻지 않음
  a.choose('gu', '북구'); // 임신 주수는 서구만
  assert.deepEqual(missing('family', a), ['parentSame', 'kid', 'nth']);
  a.setNoFamily(true);
  assert.deepEqual([a.family, missing('family', a)], [[], []]);
  a.toggleFamily('wed', true);
  assert.deepEqual([a.family, a.noFamily], [['wed'], false]);
});

test('앞의 답이 바뀌면 맞지 않게 된 답을 지운다', () => {
  const a = new Answers({ pick: { gu: '북구', workGu: '서구', people: '1', monthly: ':1280000', parentHome: 'alone' } });
  a.choose('gu', '서구'); // 직장이 있는 "다른 곳"이 사는 구와 같아짐
  a.choose('people', '2');
  a.choose('who', '두 분');
  assert.deepEqual(a.pick, { gu: '서구', people: '2', who: '두 분' });
});

test('제목, 버튼, 고른 답의 글', () => {
  const [jisu, yujin, hyunwoo] = EXAMPLES.map((x) => x.make());
  assert.equal(STEPS.gu.title(jisu), '어느 구로\n이사하나요?');
  assert.equal(STEPS.gu.title(yujin), '어느 구에\n살고 있나요?');
  assert.equal(STEPS.gu.button(jisu), '북구로 고르기');
  const values = (a) => FLOW.slice(1, -1).map((step) => STEPS[step].value(a));
  assert.deepEqual(values(jisu), ['만 27세', '비공개', '이사 예정, 한 달 안', '북구', '직장인, 직장은 북구', '없음', '회사와 소득, 집']);
  assert.deepEqual(values(yujin), ['만 35세', '비공개', '광주에 살아요', '북구', '소상공인, 가게는 북구', '아이', '가게와 소득, 집']);
  assert.deepEqual(values(hyunwoo), ['만 39세', '비공개', '광주에 살아요', '북구', '구직 중', '부모님 (같은 집)', '부모님']);
});

test('39세는 눈에 띄게 알려준다', () => {
  assert.deepEqual([null, 18, 19, 34, 35, 38, 39, 40].map((age) => ageTip(age).strong), [false, false, false, false, false, false, true, false]);
});
