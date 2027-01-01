import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before, mock } from 'node:test';
import { askJson } from '../src/gemini.js';
import { createHandler } from '../src/handle.js';
import { createLimiter } from '../src/limit.js';

const example = readFileSync(new URL('../examples/jisu.json', import.meta.url), 'utf8');
const reply = { top: { id: 'a3', reason: '먼저 살펴보면 좋아요.' }, others: ['a10', 'a20'].map((id) => ({ id, reason: '먼저 살펴보면 좋아요.' })) };
const answer = { first: ['a3', 'a10', 'a20'].map((id) => ({ id, reason: '먼저 살펴보면 좋아요.' })) };
const send = (handle, { method = 'POST', body = example, ...headers } = {}) =>
  handle(new Request('https://server.test/api/review', { method, headers, body: method === 'POST' ? body : undefined }));

const logs = [];
before(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.ALLOWED_ORIGINS = 'https://app.test/, https://two.test';
  mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
});
after(() => mock.restoreAll());

test('요청을 받아 AI의 답을 돌려준다', async () => {
  const res = await send(createHandler({ ask: async () => reply }));
  assert.match(res.headers.get('server-timing'), /^ai1;dur=\d+$/);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), answer);
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('정해 둔 웹 주소와 내 컴퓨터만 부를 수 있고, 폰 앱은 그대로 받는다', async () => {
  const handle = createHandler({ ask: async () => reply });
  const status = async (origin) => (await send(handle, origin ? { origin } : {})).status;
  assert.deepEqual(await Promise.all([null, 'https://app.test', 'https://two.test', 'http://localhost:53211'].map(status)), [200, 200, 200, 200]);
  assert.deepEqual(await Promise.all(['https://evil.test', 'http://localhost.evil.test', 'null'].map(status)), [403, 403, 403]);
  // 앱과 서버를 한곳(server.test)에 올렸을 때. 비슷한 주소는 받지 않는다.
  assert.deepEqual(await Promise.all(['https://server.test', 'http://server.test', 'https://server.test.evil.test'].map(status)), [200, 403, 403]);
  const pre = await send(handle, { method: 'OPTIONS', origin: 'https://app.test' });
  assert.deepEqual([pre.status, pre.headers.get('access-control-allow-origin'), pre.headers.get('access-control-allow-headers')], [204, 'https://app.test', 'content-type']);
});

test('잘못된 요청은 AI를 부르지 않는다', async () => {
  let calls = 0;
  const handle = createHandler({ ask: async () => calls++ });
  assert.equal((await send(handle, { method: 'GET' })).status, 405);
  assert.equal((await send(handle, { body: '{' })).status, 400);
  assert.equal((await send(handle, { body: '{}' })).status, 400);
  assert.equal((await send(handle, { body: ' '.repeat(20_001) })).status, 413);
  assert.equal(calls, 0);
});

test('한 주소에서 1분에 정해진 만큼만 받는다', async () => {
  let time = 0;
  const handle = createHandler({ ask: async () => reply, allow: createLimiter(2, () => time) });
  const from = async (ip) => (await send(handle, { 'x-real-ip': ip })).status;
  assert.deepEqual([await from('1'), await from('1'), await from('1'), await from('2')], [200, 200, 429, 200]);
  time = 60_000;
  assert.equal(await from('1'), 200);
});

test('AI가 실패하면 이유를 알리고, 받은 내용은 기록하지 않는다', async () => {
  const failing = (error) => send(createHandler({ ask: async () => { throw error; } }));
  assert.equal((await failing(Object.assign(new Error('한도'), { status: 429 }))).status, 429);
  assert.equal((await failing(new Error('끊김'))).status, 502);
  delete process.env.GEMINI_API_KEY;
  assert.equal((await send(createHandler({ ask: async () => reply }))).status, 503);
  process.env.GEMINI_API_KEY = 'test-key';
  assert.doesNotMatch(logs.join('\n'), /북구|20대|국민내일배움카드|test-key/);
});

test('Gemini를 정해진 형식으로 부르고, 생각한 글은 빼고 읽는다', async () => {
  const respond = (body, status = 200) => mock.method(globalThis, 'fetch', async () => Response.json(body, { status }));
  const ask = () => askJson({ system: '규칙', prompt: '질문', schema: { type: 'object' }, timeoutMs: 1000 });

  const called = respond({ candidates: [{ content: { parts: [{ text: '생각 중', thought: true }, { text: '{"a":' }, { text: '1}' }] } }] });
  assert.deepEqual(await ask(), { a: 1 });
  const [url, options] = called.mock.calls[0].arguments;
  assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/[\w.-]+:generateContent$/); // 키를 주소에 넣지 않음
  assert.equal(options.headers['x-goog-api-key'], 'test-key');
  assert.equal(JSON.parse(options.body).generationConfig.responseMimeType, 'application/json');

  respond({ error: { status: 'RESOURCE_EXHAUSTED', message: '보낸 글: 북구' } }, 429);
  await assert.rejects(ask, { status: 429, message: 'Gemini 오류 429 RESOURCE_EXHAUSTED' });
  respond({ candidates: [{ finishReason: 'SAFETY' }] });
  await assert.rejects(ask, /비어 있음 \(SAFETY\)/);
  respond({ candidates: [{ content: { parts: [{ text: '{"a"' }] } }] });
  await assert.rejects(ask, { message: 'AI 답이 JSON이 아님' });
});
