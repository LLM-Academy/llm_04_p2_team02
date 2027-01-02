// 날짜가 지나면 끝난 지원이 저절로 빠지는지 본다. (app/test/dates_test.dart에서 규칙 부분을 옮김)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { Result } from '../public/rules/result.js';
import { lastDayOf } from '../public/rules/youth.js';
import { catalog, day, ids } from './helpers.js';

const [jisu, yujin, hyunwoo] = EXAMPLES.map((x) => x.make);
const at = (make, now) => new Result(make(), catalog, now);
const counts = (make, now) => {
  const list = at(make, now).now;
  return [list.length, list.filter((x) => x.verdict === 'ok').length, list.filter((x) => x.verdict === 'check').length];
};

test('시연 날짜의 건수', () => {
  for (const now of [day(2026, 12, 29), day(2026, 12, 30), day(2026, 12, 31, 23, 59)]) {
    const wed = now.getDate() < 31 ? 1 : 0; // 셋 다 북구라서 보이는 안심거래 상담소는 30일(수요일)이 올해 마지막
    assert.deepEqual(counts(jisu, now), [5 + wed, 1, 4 + wed]);
    assert.deepEqual(counts(yujin, now), [14 + wed, 8 + wed, 6]);
    assert.deepEqual(counts(hyunwoo, now), [36 + wed, 13 + wed, 23]);
  }
});

test('해가 바뀌면 12월 31일에 끝나는 지원은 모두 마감으로 옮긴다', () => {
  for (const make of [jisu, yujin, hyunwoo]) {
    const before = at(make, day(2026, 12, 31)), after = at(make, day(2027, 1, 4));
    for (const x of before.ending) {
      assert.ok(!ids(after.now).includes(x.id), x.name);
      assert.ok(ids(after.closed).includes(x.id), x.name);
    }
    assert.deepEqual(after.ending, []);
    assert.equal(after.daysLeft, null);
  }
  assert.deepEqual(counts(jisu, day(2027, 1, 4)), [4, 1, 3]);
  assert.equal(counts(yujin, day(2027, 1, 4))[0], 11);
  assert.deepEqual(counts(hyunwoo, day(2027, 1, 4)), [33, 12, 21]);
});

test('끝나는 날과 남은 날', () => {
  const r = at(yujin, day(2026, 12, 29, 21));
  assert.deepEqual([r.endingTitle, r.daysLeft], ['곧 끝나는 지원', 1]); // 상담소는 30일, 나머지는 31일
  const last = at(yujin, day(2026, 12, 31, 9));
  assert.deepEqual([last.endingTitle, last.daysLeft], ['12월 31일에 끝나는 지원', 0]);
});

test('수요일에만 하는 상담은 마지막 수요일 17시까지만 보여준다', () => {
  const says = { 28: '12월 30일 14~17시가 마지막이에요', 29: '내일 14~17시가 마지막이에요', 30: '오늘 14~17시가 마지막이에요' };
  for (const [date, text] of Object.entries(says)) {
    const now = day(2026, 12, Number(date)), x = at(jisu, now).find('a3');
    assert.deepEqual([x.endsOn, x.open, x.endsText(now)], [day(2026, 12, 30), true, text]);
  }
  assert.equal(at(jisu, day(2026, 12, 31)).find('a3').open, false); // 사업은 31일까지이지만 목요일
  assert.deepEqual([9, 16, 17, 20].map((hour) => at(jisu, day(2026, 12, 30, hour)).find('a3').open), [true, true, false, false]);
  assert.equal(at(jisu, day(2026, 12, 23, 20)).find('a3').open, true); // 마지막이 아닌 수요일 저녁
  assert.ok(!ids(at(jisu, day(2026, 12, 30, 20)).ending).includes('a3'));
  assert.deepEqual(lastDayOf({ end: '2026-12-30', weekday: 3 }), day(2026, 12, 30));
  assert.deepEqual(lastDayOf({ end: '2027-12-31', weekday: 3 }), day(2027, 12, 29));
  assert.deepEqual(lastDayOf({ end: '2026-12-31' }), day(2026, 12, 31));
});

test('끝났다고 확인한 두 지원은 마감으로 옮긴다', () => {
  const now = day(2026, 12, 30);
  for (const [r, id, when] of [[at(jisu, now), 'a11', '2026년은 3/19~11/30. 2027년 운영은 전화로 확인 (062-410-8262)'], [at(yujin, now), 'b11', '2026년은 예산이 떨어져 마감. 2027년 접수는 소상공인24에서 확인']]) {
    const x = r.find(id);
    assert.deepEqual([x.open, x.when, x.icon], [false, when, 'closed']);
    assert.ok(!ids(r.now).includes(id) && ids(r.closed).includes(id));
    assert.ok(!x.ask.some((t) => t.includes('예산이 남았는지')));
  }
});

// 직장에 다니는 35세, 첫째 아이
const parent = (gu, kidYear, kidMonth) => new Answers({ age: 35, family: ['kid'], kidYear, kidMonth, pick: { sex: 'na', live: 'yes', gu, job: 'work', workSame: 'yes', nth: '1' } });

test('아동수당은 2026년 9세 미만, 2027년부터 10세 미만이다', () => {
  const yes = (year, month, now) => new Result(parent('북구', year, month), catalog, now).find('b2')?.yes;
  const last = day(2026, 12, 31), next = day(2027, 1, 1);
  assert.deepEqual(yes(2018, 1, last), ['2026년 기준 9세 미만입니다.']);
  assert.equal(yes(2017, 12, last), undefined);
  assert.deepEqual(yes(2017, 12, next), ['2027년 기준 10세 미만입니다.']);
  assert.equal(yes(2017, 1, next), undefined);
});

test('광산구 병원동행은 돌보기 어려운 가정인지 확인하고, 생후 3개월부터 알려 준다', () => {
  const x = (gu, month) => new Result(parent(gu, 2026, month), catalog, day(2026, 12, 30)).find('b5');
  assert.deepEqual(x('광산구', 9).ask, ['맞벌이, 다자녀, 한부모처럼 아이를 돌보기 어려운 가정인가요?']);
  assert.equal(x('광산구', 10), null);
  assert.deepEqual(x('동구', 10).ask, []);
});

test('보증료 지원의 소득 기준: 청년 5,000만, 청년이 아니면 6,000만, 신혼부부는 7,500만 원', () => {
  const run = (age, income, family = []) => new Result(
    new Answers({ age, noFamily: !family.length, family, pick: { sex: 'na', live: 'yes', gu: '북구', job: 'work', workSame: 'yes', income } }), catalog, day(2026, 12, 30),
  ).find('a6');
  assert.ok(run(28, '3600-5000').yes.includes('연소득이 5,000만 원 이하입니다.'));
  assert.equal(run(28, '5000-6000'), null);
  assert.ok(run(45, '5000-6000').yes.includes('연소득이 6,000만 원 이하입니다.'));
  assert.equal(run(45, '6000-7500'), null);
  assert.ok(run(28, '6000-7500', ['wed']).ask.includes('혼인신고한 지 7년이 안 된 신혼부부는 연소득 7,500만 원까지 됩니다. 해당하나요?'));
  assert.equal(run(28, '7500-99999', ['wed']), null);
});

test('공고마다 달라 확실하지 않은 나이는 확인하라고 한다', () => {
  const ask = (age, gu, id) => new Result(new Answers({ age, noFamily: true, pick: { sex: 'na', live: 'yes', gu, job: 'work', workSame: 'yes' } }), catalog, day(2026, 12, 30)).find(id).ask;
  assert.ok(ask(39, '북구', 'a1').includes('만 39세도 되는지 공고에서 확인하세요.'));
  assert.ok(ask(18, '서구', 'a8').includes('만 18세도 되는지 공고에서 확인하세요.'));
});

test('확정하는 말을 쓰지 않는다', () => {
  for (const { make } of EXAMPLES) {
    for (const x of at(make, day(2026, 12, 30)).rank) assert.doesNotMatch(x.why, /받을 수 있/);
  }
});
