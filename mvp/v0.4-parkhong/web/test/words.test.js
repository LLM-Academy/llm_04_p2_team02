// 자료의 글을 화면의 말로 바꾸는 것. 앞의 다섯은 앱의 검사(qa_test, dates_test, update_test)와 같은 값으로 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMPLES } from '../public/rules/answers.js';
import { Result } from '../public/rules/result.js';
import { Support } from '../public/rules/support.js';
import { openedText, phonesIn, phonesOf, plainDates, whenText, words } from '../public/rules/words.js';
import { catalog, day } from './helpers.js';

const jisu = (now = day(2026, 12, 31)) => new Result(EXAMPLES[0].make(), catalog, now);

test('자료에 적힌 날짜를 읽기 쉽게 바꾼다', () => {
  assert.equal(plainDates('2026-11-13부터 접수. LH청약플러스'), '2026년 11월 13일부터 접수. LH청약플러스');
  assert.equal(plainDates('2027-01-04~04-30, 07-01~10-31'), '2027년 1월 4일~4월 30일, 7월 1일~10월 31일');
  assert.equal(plainDates('2026-02-01부터. 전화 062-410-6253'), '2026년 2월 1일부터. 전화 062-410-6253');
  assert.equal(plainDates('전화 062-251-4921'), '전화 062-251-4921');
});

test('신청 안내에서 전화번호를 찾는다', () => {
  assert.deepEqual(phonesIn('전화 신청 062-251-4921'), [{ gu: '', number: '062-251-4921' }]);
  assert.deepEqual(phonesIn('건강보험공단(1577-1000), 국민행복카드 카드사'), [{ gu: '', number: '1577-1000' }]);
  assert.deepEqual(phonesIn('연중 · 주민센터 방문 · 보건복지상담센터 129', { contactLast: true }), [{ gu: '', number: '129' }]);
  assert.deepEqual(phonesIn('시간당 기본 12,790원. 2026-12-31까지'), []);
  assert.deepEqual(phonesIn('북구 062-410-6253, 동구 062-608-2114'), [{ gu: '북구', number: '062-410-6253' }, { gu: '동구', number: '062-608-2114' }]);
});

test('곧 끝나는데 자료에 그 날이 없으면 붙여 적는다', () => {
  const today = day(2026, 12, 30), x = (values) => new Support({ when: '방문 신청', endsOn: day(2026, 12, 31), ...values });
  assert.equal(whenText(x(), today), '방문 신청. 12월 31일까지');
  assert.equal(whenText(x({ when: '12월 31일까지 방문 신청' }), today), '12월 31일까지 방문 신청');
  assert.equal(whenText(x({ hours: '14~17시' }), today), '방문 신청. 12월 31일이 올해 마지막');
  assert.equal(whenText(x({ hours: '14~17시' }), day(2026, 12, 31)), '방문 신청. 오늘이 올해 마지막');
  assert.equal(whenText(x({ open: false }), today), '방문 신청');
  assert.equal(whenText(x({ endsOn: day(2027, 6, 30) }), today), '방문 신청');
});

test('지난 신청이 열린 날을 적는다', () => {
  assert.equal(openedText(day(2026, 3, 9)), '2026년에는 3월 9일에 열렸어요. 새 공고가 나왔는지 확인해 보세요.');
});

test('줄이 바뀌면 어색한 곳만 붙이고, 눈에 보이는 글자는 바꾸지 않는다', () => {
  assert.equal(words('월 20만 원, 3개월 안'), '월 20만\u00a0원, 3개월\u00a0안');
  assert.equal(words('국민연금 노후긴급자금(빌리는 돈)'), '국민연금 노후긴급자금\u200b(빌리는 돈)');
  for (const s of [...catalog.youth, ...catalog.senior, ...catalog.extra]) {
    for (const text of [s.name, s.get, s.when, s.quote ?? '']) {
      assert.equal(words(text).replaceAll('\u200b', '').replaceAll('\u00a0', ' '), plainDates(text).replaceAll('\u00a0', ' '));
    }
  }
});

test('찾은 전화번호는 모두 자료에 적힌 그대로이고, 겹치지 않는다', () => {
  for (const { make } of EXAMPLES) {
    for (const x of new Result(make(), catalog, day(2026, 12, 31)).supports) {
      const numbers = phonesOf(x).map((p) => p.number);
      assert.equal(new Set(numbers).size, numbers.length, x.name);
      for (const n of numbers) assert.ok([x.when, ...x.ask].join(' ').includes(n), `${x.name} ${n}`);
    }
  }
});
