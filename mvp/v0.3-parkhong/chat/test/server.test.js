import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanState, newState } from '../src/chat.js';
import { toItem } from '../src/present.js';

test('브라우저가 보낸 잘못된 조건은 버린다', () => {
  assert.deepEqual(cleanState(undefined, ['월세']), newState());
  const bad = { district: '없는곳', age: '27', tags: ['월세', '아무거나'], asked: ['age', 'x'], lastAsked: 'toString' };
  assert.deepEqual(cleanState(bad, ['월세']), { ...newState(), tags: ['월세'], asked: ['age'] });
  const good = { ...newState(), district: '북구', age: 27, lastAsked: 'age' };
  assert.deepEqual(cleanState(good, ['월세']), good);
});

test('화면에는 저장된 값을 보내고 원문 전체는 보내지 않는다', () => {
  const policy = {
    id: 'P', title: '이름', region: ['광주'], ageStatus: 'unknown', incomeStatus: 'limited', incomeCondition: '중위소득 60% 이하',
    applyStatus: 'none', benefit: '월 20만원', url: 'https://a', urlType: '신청 사이트', source: { url: 'https://a' }, rawText: '원문',
  };
  const item = toItem({ policy, onlyFor: null });
  assert.deepEqual(item.fields.map(({ value, check }) => [value, check]), [['광주', false], ['확인 필요', true], ['중위소득 60% 이하', false], ['상시', false]]);
  assert.equal(item.links.length, 1);
  assert.ok(!JSON.stringify(item).includes('원문"'));
});
