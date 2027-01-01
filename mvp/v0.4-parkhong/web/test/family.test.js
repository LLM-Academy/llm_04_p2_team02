// 한부모, 12세 이하 아이 수, 혼인신고 시기와, 이미 받은 답으로 더 자세히 보여주는 내용.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers } from '../public/rules/answers.js';
import { detailGroups, detailNames } from '../public/rules/detail.js';
import { Result } from '../public/rules/result.js';
import { aiRequest } from '../public/rules/review.js';
import { catalog, day } from './helpers.js';

const today = day(2027, 1, 1, 10);
const set = (...v) => new Set(v);
const person = ({ pick, kid, ...rest } = {}) => new Answers({
  age: 33, ...(kid && { family: ['kid'], kidYear: kid[0], kidMonth: kid[1] }), ...rest,
  pick: { sex: 'na', live: 'yes', gu: '북구', job: 'work', workSame: 'yes', ...pick },
});
const at = (a, id, now = today) => new Result(a, catalog, now).find(id);
const facts = (a, id, now) => at(a, id, now).facts.map((f) => f.text).join(' ');
const keys = (a, now = today) => detailGroups(a, catalog, now).flatMap((g) => g.questions.map((q) => q.key));
const wed = (wedded, rest = {}) => person({ extra: set('marry'), more: wedded ? { wedded: set(wedded) } : {}, ...rest });

test('한부모와 아이 수는 아이를 키우는 사람에게만, 혼인신고는 결혼을 고른 사람에게만 묻는다', () => {
  const asked = (a) => keys(a).filter((k) => ['single', 'young', 'wedded'].includes(k));
  assert.deepEqual(asked(person({ noFamily: true })), []);
  assert.deepEqual(asked(person({ kid: [2022, 3], pick: { nth: '1' } })), ['single']);
  assert.deepEqual(asked(person({ kid: [2022, 3], pick: { nth: '2' } })), ['single', 'young']);
  assert.deepEqual(asked(wed()), ['wedded']);
  const options = (a, now) => detailGroups(a, catalog, now).flatMap((g) => g.questions).find((q) => q.key === 'wedded').options.map(([v]) => v);
  assert.deepEqual(options(person({ family: ['wed'] }), today), ['soon', 'later']);
  assert.ok(options(wed(), today).includes('new') && !options(wed(), day(2026, 12, 30)).includes('new'));
  const a = person({ kid: [2022, 3], pick: { nth: '2' }, more: { single: set('yes'), young: set('2') } });
  assert.deepEqual(asked(a), ['single', 'young']);
  assert.ok(detailNames(a).includes('아이'));
});

test('한부모: 아이돌봄 시간, 버팀목 금리, 심리상담 본인부담, 광산구 병원동행', () => {
  const kid = [2022, 3], pick = { nth: '2' }, more = { single: set('yes') };
  const a = person({ kid, pick, more, extra: set('mind') });
  assert.match(facts(a, 'b8'), /1,080시간/);
  assert.match(facts(a, 'a2'), /1\.0%p/);
  assert.doesNotMatch(facts(a, 'a2'), /0\.5%p/); // 자녀 수 우대와 겹쳐 적용되지 않음
  assert.match(facts(a, 'x220'), /본인부담이 0%/);
  const gwangsan = (m) => at(person({ kid, pick: { ...pick, gu: '광산구' }, more: m }), 'b5', day(2026, 12, 30));
  assert.deepEqual([gwangsan().verdict, gwangsan(more).verdict], ['check', 'ok']);
  assert.equal(facts(person({ kid, pick, more: { single: set('no') } }), 'b8'), '');
});

test('아이 수: 12세 이하 2명, 자녀 수별 금리와 이율, 산모·신생아 기간', () => {
  const kid = [2022, 3], of = (nth, rest) => person({ kid, pick: { nth }, ...rest });
  assert.match(facts(of('2', { more: { young: set('2') } }), 'b8'), /10%를 더/);
  for (const [nth, rate] of [['1', '0.3'], ['2', '0.5'], ['3', '0.7']]) {
    assert.match(facts(of(nth), 'a2'), new RegExp(`연 ${rate}%p`));
    assert.match(facts(of(nth, { extra: set('marry') }), 'x165'), new RegExp(`연 ${rate}%p`));
  }
  assert.match(facts(of('1', { extra: set('marry') }), 'x167'), /0\.7%이고, 6년/);
  assert.match(facts(of('2', { extra: set('marry') }), 'x167'), /1\.0%이고, 최대 8년/);
  assert.equal(facts(wed(), 'x167'), '');
  const born = (nth) => at(person({ kid: [2027, 1], pick: { nth } }), 'b14').amount;
  assert.deepEqual([born('1'), born('2')], ['표준 10일 방문', '표준 15일 방문']);
  // 막내가 첫째로 바뀌면 앞서 고른 답은 쓰지 않는다
  assert.equal(facts(of('1', { more: { young: set('2') } }), 'b8'), '');
});

test('국민취업지원제도: 같은 가구의 아이와 70세 이상 부모님 수만큼 월 10만 원', () => {
  const seek = { job: 'none', now: 'seek' };
  const parent = (age, same) => person({ family: ['parent'], parentAge: age, pick: { ...seek, parentSame: same } });
  assert.match(facts(parent(72, 'yes'), 'a21'), /월 70만 원/);
  for (const a of [parent(69, 'yes'), parent(72, 'no'), parent(null, 'yes'), person({ noFamily: true, pick: seek })]) assert.equal(facts(a, 'a21'), '');
  const both = person({ family: ['parent', 'kid'], kidYear: 2022, kidMonth: 3, parentAge: 72, pick: { ...seek, parentSame: 'yes', nth: '2' }, more: { young: set('2') } });
  assert.match(facts(both, 'a21'), /3명이면 월 90만 원/);
});

test('혼인신고 시기: 지원금은 2027년부터, 세액공제는 2026년까지, 대출은 7년 이내', () => {
  const hard = (when, now) => ['x163', 'x164', 'x165', 'x166', 'x167'].filter((id) => at(wed(when), id, now).hard);
  assert.deepEqual(hard(), []);
  assert.deepEqual(hard('new'), ['x164']);
  assert.deepEqual(hard('tax'), ['x163']);
  assert.deepEqual(hard('mid'), ['x163', 'x164']);
  assert.deepEqual(hard('over'), ['x163', 'x164', 'x165', 'x166', 'x167']);
  assert.deepEqual(hard('soon'), ['x164']);
  assert.deepEqual(hard('soon', day(2026, 12, 30)), []);
  for (const id of ['x165', 'x166', 'x167']) {
    const before = at(wed(), id), after = at(wed('mid'), id);
    assert.match(before.ask.join(), /혼인/, id);
    assert.doesNotMatch(after.ask.join(), /혼인/, id);
    assert.ok(after.yes.includes('혼인신고한 지 7년이 안 됐습니다.') && after.ask.length === before.ask.length, id);
  }
  assert.match(at(wed('later'), 'x165').ask.join(), /3개월 안으로 다가온 뒤/);
  // 맞지 않는 것은 묶음에서 빠지고 "어려워 보여요"로 간다
  const r = new Result(wed('over'), catalog, today);
  assert.ok(!r.byField.extra.some((x) => x.id === 'x163') && r.hard.some((x) => x.id === 'x163'));
});

test('보증료 지원: 신고 7년 이내이면 소득 7,500만 원까지, 아니면 청년 기준', () => {
  const a6 = (when, income, age = 33) => at(wed(when, { age, pick: { income } }), 'a6');
  assert.match(a6(null, '5000-7500').ask.join(), /7년이 안 된 신혼부부/);
  assert.ok(a6('mid', '5000-7500').yes.includes('연소득이 7,500만 원 이하입니다.'));
  for (const when of ['over', 'soon']) assert.equal(a6(when, '5000-7500'), null, when);
  assert.match(a6('mid', '0-3600', 45).facts[0].text, /나이와 상관없이/);
});

test('세 가지 답은 저장하거나 AI에 보내지 않고, 자세한 내용은 확정해서 말하지 않는다', () => {
  const a = person({ kid: [2022, 3], pick: { nth: '2' }, extra: set('marry', 'mind'), more: { single: set('yes'), young: set('2'), wedded: set('mid') } });
  const r = new Result(a, catalog, today);
  assert.doesNotMatch(JSON.stringify(a), /single|young|wedded/);
  assert.doesNotMatch(JSON.stringify(aiRequest(r)), /한부모|혼인|1,080|facts/);
  const all = r.supports.flatMap((x) => x.facts);
  assert.ok(all.length >= 5);
  for (const f of all) assert.ok(!/받을 수 있|대상입니다|대상이에요/.test(f.text) && f.name && f.url.startsWith('https://'), f.text);
});
