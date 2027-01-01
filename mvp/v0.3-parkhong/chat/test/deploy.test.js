import assert from 'node:assert/strict';
import test from 'node:test';
import { remember } from '../src/cache.js';
import { createLimiter } from '../src/limit.js';

test('한 주소의 새 질문을 1분에 정해진 만큼만 받는다', () => {
  let time = 0;
  const allow = createLimiter(2, () => time);
  assert.deepEqual([allow('a'), allow('a'), allow('a'), allow('b')], [true, true, false, true]);
  time = 59_999;
  assert.equal(allow('a'), false);
  time = 60_000;
  assert.equal(allow('a'), true);
});

test('이미 아는 질문은 AI가 필요 없다고 알려준다', async () => {
  const run = remember(async () => 1, { 예시: {} });
  assert.deepEqual([run.knows('예시', null), run.knows('월세', null)], [true, false]);
  await run('월세', null);
  assert.equal(run.knows('월세', null), true);
});
