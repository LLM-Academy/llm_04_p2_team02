import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { remember } from '../src/cache.js';
import { failText } from '../src/chat.js';
import { askJson } from '../src/gemini.js';

const readText = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('화면의 예시 버튼은 모두 미리 뽑아 둔 조건이 있다', async () => {
  const presets = JSON.parse(await readText('../config/presets.json'));
  const tags = Object.keys(JSON.parse(await readText('../config/tags.json')).tags);
  const buttons = [...(await readText('../public/index.html')).matchAll(/<li><button type="button">(.*?)<\/button>/g)].map((m) => m[1]);
  assert.deepEqual(buttons, Object.keys(presets));
  assert.ok(Object.values(presets).every((found) => found.tags.every((tag) => tags.includes(tag))));
});

test('같은 질문은 한 번만 부르고, 직전 질문이 다르면 따로 부른다', async () => {
  let calls = 0;
  const ask = remember(async (message) => ({ message, n: ++calls }), { 예시: { n: 0 } });
  await Promise.all([ask('월세  지원', null), ask(' 월세 지원', null)]);
  await ask('월세 지원', null);
  assert.equal(calls, 1);
  await ask('월세 지원', 'age');
  assert.equal(calls, 2);
  assert.equal((await ask('예시', null)).n, 0);
  assert.equal(calls, 2);
});

test('실패한 답은 기억하지 않고, 오래된 것부터 지운다', async () => {
  let calls = 0;
  const flaky = remember(async () => { if (++calls === 1) throw new Error('x'); return calls; });
  await assert.rejects(flaky('가', null));
  assert.equal(await flaky('가', null), 2);
  let count = 0;
  const small = remember(async () => ++count, {}, 2);
  for (const message of ['가', '나', '다', '가']) await small(message, null);
  assert.equal(count, 4);
});

test('한도 초과는 다시 시도하지 않고 분당과 하루를 구분한다', async (t) => {
  const quota = (name) => JSON.stringify({ error: { message: 'x'.repeat(400), details: [{ quotaId: `GenerateRequests${name}PerProjectPerModel-FreeTier` }] } });
  const options = { model: 'm', system: '', prompt: '', schema: {}, apiKey: 'k', maxTries: 2, retryOnLimit: false };
  for (const [name, daily, word] of [['PerMinute', false, '1분 뒤'], ['PerDay', true, '오늘']]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(quota(name), { status: 429 }));
    const error = await askJson(options).catch((e) => e);
    assert.deepEqual([fetch.mock.callCount(), error.status, error.daily], [1, 429, daily]);
    assert.ok(failText(error).includes(word));
    fetch.mock.restore();
  }
  assert.ok(failText({ status: 503 }).includes('붐벼'));
});
