import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanState, newState, reply } from '../src/chat.js';
import { knownAgeText } from '../src/present.js';
import { search } from '../src/search.js';

const TODAY = '2026-12-29';
const policy = (id, over = {}) => ({
  id, region: ['광주'], tags: ['월세'], ageStatus: 'limited', ageMin: 19, ageMax: 39,
  incomeStatus: 'none', applyStatus: 'none', applyEnd: null, closed: false, ...over,
});
const none = { onTopic: true, elsewhere: false, district: null, age: null, birthYear: null, tags: [], declined: false };
const ids = (policies, conditions) => search(policies, conditions, TODAY).items.map(({ policy: p }) => p.id);
const user = { age: 27, tags: ['월세'] };

test('광주와 전국만 남기고 다른 지역은 뺀다', () => {
  const list = [policy('A'), policy('B', { region: ['전국'] }), policy('C', { region: ['부산'] }), policy('D', { region: ['전남 강진군'] }), policy('F', { region: ['경기 광주시'] }), policy('E', { region: ['광주', '전남'] })];
  assert.deepEqual(ids(list, user), ['A', 'E', 'B']);
});

test('구를 말하면 다른 구 정책을 빼고, 말하지 않으면 대상 구를 알려준다', () => {
  const list = [policy('A', { region: ['광주 북구'] }), policy('B', { region: ['광주 서구'] })];
  assert.deepEqual(ids(list, { ...user, district: '북구' }), ['A']);
  assert.equal(search(list, user, TODAY).items[0].onlyFor, '광주 북구');
});

test('나이가 안 맞으면 빼고, 모르면 남겨서 확인 필요로 표시한다', () => {
  const list = [policy('A'), policy('B', { ageStatus: 'unknown', ageMin: null, ageMax: null }), policy('C', { ageStatus: 'none', ageMin: null, ageMax: null })];
  const { items } = search(list, { ...user, age: 50 }, TODAY);
  assert.deepEqual(items.map(({ policy: p, unknown }) => [p.id, unknown]), [['C', []], ['B', ['나이']]]);
});

test('태어난 연도로 말하면 가능한 두 나이 중 하나라도 맞는 정책을 남긴다', () => {
  const list = [policy('A', { ageMax: 26 }), policy('B', { ageMin: 27 }), policy('C', { ageMax: 25 }), policy('D', { ageMin: 28 })];
  assert.deepEqual(ids(list, { birthYear: 1999, tags: ['월세'] }), ['A', 'B']);
  const out = reply({ ...none, birthYear: 1999, tags: ['월세'] }, newState(), list, TODAY);
  assert.deepEqual([out.total, out.followUp, knownAgeText(out.state, TODAY)], [2, null, '1999년생 (만 26~27세)']);
  assert.equal(knownAgeText(out.state, '2027-01-01'), '1999년생 (만 27~28세)');
});

test('나이와 태어난 연도는 마지막에 말한 것을 쓰고, 이상한 연도는 버린다', () => {
  const say = (found, state) => reply({ ...none, ...found }, state, [policy('A')], TODAY).state;
  const born = say({ birthYear: 1999, age: 24, tags: ['월세'] }, newState());
  assert.deepEqual([born.age, born.birthYear], [null, 1999]);
  const aged = say({ age: 30 }, born);
  assert.deepEqual([aged.age, aged.birthYear, knownAgeText(aged, TODAY)], [30, null, '30세']);
  assert.equal(say({ birthYear: 2050 }, aged).age, 30);
  assert.equal(cleanState({ birthYear: 1800 }, []).birthYear, null);
  assert.equal(cleanState({ birthYear: 1999 }, []).birthYear, 1999);
});

test('마감된 정책을 빼고 오늘까지인 정책은 남긴다', () => {
  const list = [policy('A', { closed: true }), policy('B', { applyEnd: '2026-12-28' }), policy('C', { applyEnd: TODAY })];
  assert.deepEqual(ids(list, user), ['C']);
});

test('태그가 많이 맞는 순서로 최대 5개', () => {
  const list = [...'ABCDEF'].map((id) => policy(id)).concat(policy('Z', { tags: ['월세', '대출'] }), policy('X', { tags: ['취업'] }));
  assert.deepEqual(ids(list, { ...user, tags: ['월세', '대출'] }), ['Z', 'A', 'B', 'C', 'D']);
});

test('지원을 먼저 묻고, 나이는 결과를 보여준 뒤에 묻는다', () => {
  const ask = (found, state = newState()) => reply({ ...none, ...found }, state, [policy('A')], TODAY);
  const first = ask({ district: '북구' });
  assert.deepEqual([first.slot, first.state.district], ['tags', '북구']);
  const second = ask({ tags: ['월세'] }, first.state);
  assert.deepEqual([second.type, second.total, second.state.district], ['results', 1, '북구']);
  assert.ok(second.followUp.includes('몇 살') && second.state.lastAsked === 'age');
  const third = ask({ age: 27 }, second.state);
  assert.deepEqual([third.type, third.total, third.followUp], ['results', 1, null]);
  assert.equal(ask({ age: 50 }, second.state).total, 0);
});

test('나이를 말하지 않고 다른 것을 물으면 나이를 다시 묻지 않는다', () => {
  const list = [policy('A'), policy('B', { tags: ['취업'] })];
  const first = reply({ ...none, tags: ['월세'] }, newState(), list, TODAY);
  const second = reply({ ...none, tags: ['취업'] }, first.state, list, TODAY);
  assert.deepEqual([Boolean(first.followUp), second.total, second.followUp], [true, 1, null]);
});

test('결과가 없으면 나이를 묻지 않는다', () => {
  assert.equal(reply({ ...none, tags: ['문화'] }, newState(), [policy('A')], TODAY).followUp, null);
});

test('광주 밖에 살면 안내하고 이전 조건을 유지한다', () => {
  const state = { ...newState(), age: 27 };
  const out = reply({ ...none, elsewhere: true, tags: ['월세'] }, state, [policy('A')], TODAY);
  assert.deepEqual([out.type, out.state], ['notice', state]);
});

test('나이를 말하지 않겠다고 하면 같은 목록을 다시 보여주지 않는다', () => {
  const state = { ...newState(), tags: ['월세'], asked: ['age'], lastAsked: 'age' };
  const out = reply({ ...none, declined: true }, state, [policy('A')], TODAY);
  assert.deepEqual([out.type, out.state.lastAsked, out.state.asked], ['notice', null, ['age']]);
});

test('찾는 지원을 답하지 않으려 하면 있는 조건만으로 찾는다', () => {
  const state = { ...newState(), district: '북구', asked: ['tags'], lastAsked: 'tags' };
  assert.equal(reply({ ...none, declined: true }, state, [policy('A')], TODAY).type, 'results');
});

test('관계없는 말에는 안내하고 이전 조건을 유지한다', () => {
  const state = { ...newState(), district: '북구', age: 27 };
  const out = reply({ ...none, onTopic: false }, state, [], TODAY);
  assert.deepEqual([out.type, out.state], ['notice', state]);
});

test('대출을 찾은 것이 아니면 대출을 뒤에 보여준다', () => {
  const list = [policy('A', { tags: ['월세', '대출'] }), policy('B')];
  assert.deepEqual(ids(list, user), ['B', 'A']);
  assert.deepEqual(ids(list, { ...user, tags: ['월세', '대출'] }), ['A', 'B']);
});
