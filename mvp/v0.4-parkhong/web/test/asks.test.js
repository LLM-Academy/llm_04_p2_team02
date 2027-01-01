// 확인할 것을 "내가 답하면 사라지는 것"과 "기관이나 회사에 물어볼 것"으로 나누는 규칙
import assert from 'node:assert/strict';
import test from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { splitAsks } from '../public/rules/asks.js';
import { Result } from '../public/rules/result.js';
import { sayOptions } from '../public/rules/said.js';
import { catalog, day } from './helpers.js';

const now = day(2027, 1, 1);
const [jisu, yujin, hyunwoo] = EXAMPLES.map(({ make }) => make);
const result = (a) => new Result(a, catalog, now);
const HAVE = '전세보증금반환보증에 가입했나요?', CARE = '장기요양 등급이 있나요? 있으면 받을 수 없습니다.';

test('모든 확인할 것이 빠짐없이 한 번씩 나뉜다', () => {
  for (const make of [jisu, yujin, hyunwoo]) {
    const r = result(make());
    for (const x of r.now) {
      const { settings, direct, others, know } = splitAsks(r, x);
      const all = [...new Set(settings.flatMap((s) => s.texts)), ...direct.map((d) => d.text), ...others, ...know];
      assert.deepEqual([...all].sort(), [...x.ask].sort(), x.id);
    }
  }
});

test('설정의 질문으로 사라지는 것은 그 질문이 붙고, 답하면 실제로 사라진다', () => {
  const a = jisu(), r = result(a), { settings, direct, others } = splitAsks(r, r.find('a6'));
  assert.deepEqual(settings.map(({ q, texts }) => [q.key, texts]), [['deposit', ['보증금이 3억 원 이하인가요?']]]);
  assert.deepEqual(direct.map((d) => d.text), [HAVE]);
  assert.equal(others.length, 3);
  a.toggleMore('deposit', settings[0].q.options[0][0]);
  assert.ok(!result(a).find('a6').ask.includes('보증금이 3억 원 이하인가요?'));
});

test('가구 소득은 가족 수부터 묻고, 고른 뒤에는 소득을 묻는다', () => {
  const a = yujin(), keys = () => splitAsks(result(a), result(a).find('b8')).settings.map(({ q }) => q.key);
  assert.deepEqual(keys(), ['people']);
  a.choose('people', '3');
  assert.deepEqual(keys(), ['monthly']);
});

test('맞는다고 답하면 사라지고, 안 맞거나 모르면 기관에 물어볼 것에 남는다', () => {
  const a = jisu(), ask = (b) => result(b).find('a6').ask;
  a.say(HAVE, 'fit');
  assert.ok(!ask(a).includes(HAVE));
  for (const value of ['not', 'unsure']) {
    a.say(HAVE, value);
    const r = result(a), x = r.find('a6');
    assert.ok(x.ask.includes(HAVE));
    assert.equal(x.hard, ''); // 글만 보고 한 답으로 지원을 빼지 않는다.
    assert.ok(splitAsks(r, x).others.includes(HAVE));
  }
  a.say(HAVE, null);
  assert.deepEqual(a.said, {});
});

test('모두 맞는다고 답해야 조건이 맞아 보인다', () => {
  const a = hyunwoo(), x = result(a).find('c9');
  assert.equal(x.verdict, 'check');
  for (const t of x.ask.slice(1)) a.say(t, 'fit');
  assert.equal(result(a).find('c9').verdict, 'check');
  a.say(x.ask[0], 'fit');
  assert.equal(result(a).find('c9').verdict, 'ok');
});

test('고른 상황의 지원은 모두 답해도 맞아 보인다고 하지 않는다', () => {
  const a = new Answers({ age: 35, kidYear: 2018, kidMonth: 3, family: ['kid', 'multi'], pick: { sex: 'na', live: 'yes', gu: '북구', job: 'none', now: 'rest', nth: '1' } });
  const x = new Result(a, catalog, now).supports.find((s) => s.field === 'extra' && s.ask.length && s.ask.every(sayOptions));
  assert.ok(x);
  for (const t of x.ask) a.say(t, 'fit');
  const y = result(a).find(x.id);
  assert.equal(y.verdict, 'check');
  assert.equal(y.ask.length, 1);
});

test('"없나요", "않나요"처럼 헷갈리는 말끝은 버튼에 뜻을 적는다', () => {
  const two = (t) => sayOptions(t).slice(0, 2).map(([, text]) => text);
  assert.deepEqual(two(CARE), ['없어요', '있어요']);
  assert.deepEqual(two('예전에 참여한 적이 없나요?'), ['없어요', '있어요']);
  assert.deepEqual(two('다른 이자 지원을 받고 있지 않나요?'), ['안 받아요', '받고 있어요']);
  assert.deepEqual(two('기초연금을 받고 있나요?'), ['네', '아니요']);
  assert.equal(sayOptions('처음 보는 조건이지 않나요?'), null);
});

test('기관이나 회사만 아는 것에는 답하는 버튼을 두지 않는다', () => {
  for (const t of ['회사가 감면 대상 업종인가요? 회사에 물어보세요.', '광주에 남은 예산이 있는지 확인하세요.', '혼자 생활하기 어려운가요? 등급은 공단이 심사해 정합니다.']) assert.equal(sayOptions(t), null);
});

test('바로 답한 것은 저장하지 않는다', () => {
  const a = jisu();
  a.say('기초연금을 받고 있나요?', 'fit');
  assert.ok(!JSON.stringify(a).includes('기초연금'));
  assert.deepEqual(a.copy().said, a.said);
});
