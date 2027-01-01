// 건강보험료로 소득 구간 어림하기: 기준표, 모를 때, 쓰는 지원, 저장하지 않는 것.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers } from '../public/rules/answers.js';
import { answerText, detailGroups } from '../public/rules/detail.js';
import { premiumGuess, premiumOf, premiumSays, setPremium } from '../public/rules/premium.js';
import { Result } from '../public/rules/result.js';
import { aiRequest } from '../public/rules/review.js';
import { catalog, day } from './helpers.js';

const today = day(2027, 1, 1, 10);
const of = (type, paid, people = '3', baby = false) => new Answers({
  age: 32, noFamily: !baby, family: baby ? ['kid'] : [], kidYear: baby ? 2027 : null, kidMonth: baby ? 1 : null,
  pick: { sex: 'na', live: 'yes', gu: '북구', job: 'work', workSame: 'yes', ...(people && { people }), ...(baby && { nth: '1' }) },
  more: { ...(type && { premiumType: new Set([type]) }), ...(paid && { premium: new Set([String(paid)]) }) },
});
const under = (...args) => premiumGuess(of(...args), today)?.under;

test('가입 종류와 가족 수마다 그해 기준표로 견준다', () => {
  assert.deepEqual([under('work', 314028), under('work', 314029)], [true, false]);
  assert.deepEqual([under('local', 260569), under('local', 260570), under('mix', 321680), under('mix', 321681)], [true, false, true, false]);
  assert.deepEqual([under('work', 148783, '1'), under('local', 78390, '1')], [true, false]);
  assert.equal(premiumGuess(of('work', 290170), day(2026, 12, 30)).under, false);
  assert.equal(premiumGuess(of('work', 290170), today).under, true);
  assert.equal(under('work', 900000, '6'), null); // 6명 이상은 넘는다고 하지 않는다
});

test('모르면 비워 둘 수 있고, 모자란 것이나 그해의 표가 없으면 어림하지 않는다', () => {
  for (const a of [of(), of('work'), of('work', 100000, null), of('mix', 100000, '1'), of('dep', 100000)]) assert.equal(premiumGuess(a, today), null);
  assert.equal(premiumSays(of(), today), null);
  assert.match(premiumSays(of('work', 100000, null), today).title, /가족 수/);
  assert.match(premiumSays(of('dep'), today).title, /내 이름으로/);
  assert.match(premiumSays(of('work', 100000), day(2028, 1, 1)).title, /기준표가 아직/);
  assert.match(premiumSays(of('work', 100000), today).text, /314,028원.*857만 8천 원.*참고용 추정/);
});

test('산모·신생아 건강관리에만 참고로 보여주고, 판정과 건수는 바꾸지 않는다', () => {
  const look = (a) => new Result(a, catalog, today), plain = look(of(null, 0, '3', true));
  for (const [paid, word] of [[200000, /150% 이하로 보여요.*추정/], [500000, /150%를 넘어 보여요.*추정/]]) {
    const r = look(of('work', paid, '3', true));
    assert.match(r.find('b14').facts.map((f) => f.text).join(), word);
    assert.deepEqual(r.supports.map((x) => [x.id, x.verdict, x.hard, x.ask]), plain.supports.map((x) => [x.id, x.verdict, x.hard, x.ask]));
    assert.deepEqual(r.supports.filter((x) => JSON.stringify(x.facts).includes('건강보험료')).map((x) => x.id), ['b14']);
  }
});

test('적은 보험료는 쉼표가 있어도 읽고, 저장하거나 AI에 보내지 않는다', () => {
  const a = of('work', 0, '3', true);
  setPremium(a, '243,210원');
  assert.equal(premiumOf(a), 243210);
  const q = detailGroups(a, catalog, today).flatMap((g) => g.questions).find((x) => x.key === 'premium');
  assert.equal(answerText(a, q), '건강보험료 월 243,210원');
  assert.doesNotMatch(JSON.stringify(a), /premium|243210/);
  assert.doesNotMatch(JSON.stringify(aiRequest(new Result(a, catalog, today))), /premium|243|건강보험료/);
  setPremium(a, '모름');
  assert.equal(a.more.premium, undefined);
});

test('아이돌봄은 2027년부터 새 요금과 소득·재산 기준을 적는다', () => {
  const care = (now) => new Result(new Answers({ age: 35, family: ['kid'], kidYear: 2024, kidMonth: 3, pick: { sex: 'na', live: 'yes', gu: '북구', job: 'work', workSame: 'yes', nth: '1' } }), catalog, now).find('b8');
  assert.match(care(day(2026, 12, 30)).get, /12,790원/);
  assert.match(care(today).get, /13,430원.*재산/);
  assert.match(care(today).ask.join(), /소득과 재산을 함께/);
});
