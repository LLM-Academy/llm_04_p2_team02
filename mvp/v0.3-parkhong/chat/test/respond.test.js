// 질문 하나에 답하는 것. AI는 부르지 않고 본다.
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { MODELS } from '../config/models.js';
import { newState } from '../src/chat.js';
import { PER_MINUTE } from '../src/limit.js';
import { handle, respond } from '../src/respond.js';

const EXAMPLE = '월세 지원 있어?';
const post = (body) => new Request('http://localhost/api/chat', { method: 'POST', body });
const found = (values) => ({ onTopic: true, district: null, elsewhere: false, age: null, birthYear: null, tags: [], declined: false, ...values });

beforeEach(() => { delete process.env.GEMINI_API_KEY; });

function fakeAi(t, values) {
  return t.mock.method(globalThis, 'fetch', async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(found(values)) }] } }] }));
}

test('예시 질문은 키가 없어도, AI를 부르지 않고 답한다', async (t) => {
  const ai = t.mock.method(globalThis, 'fetch', () => assert.fail('AI를 부름'));
  const { status, json } = await respond({ message: EXAMPLE, state: { ...newState(), district: '북구', age: 27 } }, 'a');
  assert.equal(status, 200);
  assert.ok(json.items.length > 0);
  assert.deepEqual([json.state.district, json.state.age, json.knownAge, json.followUp], ['북구', 27, '27세', null]); // 넘겨받은 나이를 다시 묻지 않음
  assert.equal(ai.mock.callCount(), 0);
});

test('키가 없으면 직접 적은 질문은 밖으로 보내지 않고 알려준다', async (t) => {
  const ai = t.mock.method(globalThis, 'fetch', () => assert.fail('AI를 부름'));
  const { status, json } = await respond({ message: '키 없이 물어보는 말', state: null }, 'b');
  assert.deepEqual([status, json], [503, { error: '지금은 첫 화면의 예시 질문만 답할 수 있어요.' }]);
  assert.equal(ai.mock.callCount(), 0);
});

test('AI에는 질문만 보내고, 넘겨받은 나이와 구는 보내지 않는다', async (t) => {
  process.env.GEMINI_API_KEY = 'test';
  const ai = fakeAi(t, { tags: ['월세'] });
  const { status, json } = await respond({ message: '방값이 부담돼요', state: { ...newState(), district: '광산구', age: 38 } }, 'c');
  assert.equal(status, 200);
  assert.deepEqual([json.state.district, json.state.age], ['광산구', 38]);
  const [url, { body }] = ai.mock.calls[0].arguments, sent = JSON.parse(body).contents[0].parts[0].text;
  assert.ok(url.includes(MODELS.extract));
  assert.ok(sent.includes('방값이 부담돼요'));
  assert.doesNotMatch(sent, /광산구|38/);
});

test('한 곳에서 너무 많이 물으면 잠시 막는다', async (t) => {
  process.env.GEMINI_API_KEY = 'test';
  fakeAi(t, { tags: ['취업'] });
  const statuses = [];
  for (let i = 0; i <= PER_MINUTE; i++) statuses.push((await respond({ message: `질문 ${i}번`, state: null }, 'd')).status);
  assert.deepEqual([statuses.slice(0, -1).every((s) => s === 200), statuses.at(-1)], [true, 429]);
});

test('읽을 수 없거나 비었거나 너무 긴 질문은 답하지 않는다', async () => {
  for (const body of ['{', '', 'null', '{}', '{"message":7}', JSON.stringify({ message: ' ' }), JSON.stringify({ message: '가'.repeat(301) }), JSON.stringify({ message: '가', state: 'x'.repeat(10_000) })]) {
    const answer = await handle(post(body), 'e');
    assert.equal(answer.status, 400, body.slice(0, 30));
    assert.ok((await answer.json()).error);
  }
  assert.equal((await handle(post(JSON.stringify({ message: EXAMPLE })), 'e')).status, 200);
});

test('시연용으로 물으면 12월 30일 기준으로 찾는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-04T10:00:00+09:00') });
  const titles = async (demo) => (await respond({ message: EXAMPLE, demo, state: { ...newState(), district: '북구', age: 27 } }, 'f')).json.items.map((x) => x.title);
  const [now, then] = [await titles(false), await titles(true)];
  assert.ok(then.includes('전·월세 안심거래 상담소 운영'));
  assert.ok(!now.includes('전·월세 안심거래 상담소 운영')); // 올해 사업이 끝남
  assert.deepEqual(await titles('2020-01-01'), now); // 날짜를 마음대로 넣을 수는 없다
});
