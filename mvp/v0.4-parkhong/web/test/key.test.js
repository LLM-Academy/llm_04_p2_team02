// AI 추천과 채팅이 저마다의 키를 쓰는지. 가짜 키로 보고, 구글에는 아무것도 보내지 않는다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { POST } from '../../api/chat.js';
import review from '../../api/review.js';

const example = readFileSync(new URL('../../app/server/examples/jisu.json', import.meta.url), 'utf8');
const real = globalThis.fetch;
let keys;

beforeEach(() => {
  keys = new Set();
  process.env.GEMINI_API_KEY = 'chat-test';
  globalThis.fetch = async (url, { headers }) => {
    keys.add(headers['x-goog-api-key']);
    return Response.json({ error: { status: 'INVALID_ARGUMENT' } }, { status: 400 });
  };
});
afterEach(() => {
  globalThis.fetch = real;
  delete process.env.GEMINI_API_KEY;
  delete process.env.REVIEW_GEMINI_API_KEY;
});

const send = (body) => new Request('http://localhost/api', { method: 'POST', body });

test('추천용 키가 있으면 AI 추천만 그 키를 쓴다', async () => {
  process.env.REVIEW_GEMINI_API_KEY = 'review-test';
  await review.fetch(send(example));
  assert.deepEqual([...keys], ['review-test']);
  keys.clear();
  await POST(send(JSON.stringify({ message: '북구 사는데 방값이 걱정이야' })));
  assert.deepEqual([...keys], ['chat-test']);
});

test('추천용 키가 없으면 채팅의 키를 같이 쓴다', async () => {
  await review.fetch(send(example));
  assert.deepEqual([...keys], ['chat-test']);
});
