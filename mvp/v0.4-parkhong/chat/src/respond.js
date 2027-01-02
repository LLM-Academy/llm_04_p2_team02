// 화면이 보낸 질문 하나에 답한다. express 서버(server.js)와 버셀(../../api/chat.js)이 함께 쓴다.
import { ask, needsAi, tagNames } from './ask.js';
import { cleanState, failText } from './chat.js';
import { PER_MINUTE, createLimiter } from './limit.js';
import { knownAgeText, toItem } from './present.js';

const MAX_LENGTH = 300; // 질문 글자 수
const MAX_BODY = 10_000; // 받은 글 전체의 글자 수
const DEMO_DAY = '2026-12-30'; // 앱의 시연용 주소(?demo)와 같은 날
const allow = createLimiter();

const answer = (status, json) => ({ status, json });

// body는 { message, state, demo }, address는 접속 주소. demo가 true면 시연용 날짜로 찾는다. 답은 { status, json }.
export async function respond(body, address) {
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > MAX_LENGTH) return answer(400, { error: `질문을 1~${MAX_LENGTH}자로 적어 주세요.` });
  const before = cleanState(body.state, tagNames), today = body.demo === true ? DEMO_DAY : undefined;
  if (needsAi(message, before)) {
    if (!process.env.GEMINI_API_KEY) return answer(503, { error: '지금은 첫 화면의 예시 질문만 답할 수 있어요.' });
    if (!allow(address)) return answer(429, { error: `새 질문은 1분에 ${PER_MINUTE}번까지 할 수 있어요. 잠시 뒤에 다시 보내 주세요.` });
  }
  try {
    const { type, text, items = [], more = [], followUp = null, state } = await ask(message, before, today);
    return answer(200, { type, text, items: items.map(toItem), more: more.map(toItem), followUp, knownAge: knownAgeText(state, today), state });
  } catch (error) {
    // 질문 내용은 기록하지 않는다.
    console.error('답변 실패:', error.status ?? error.message, error.daily ? '(하루 한도)' : '');
    return answer(error.status === 429 ? 429 : 503, { error: failText(error) });
  }
}

// 웹 표준 Request를 받아 Response로 답한다.
export async function handle(request, address) {
  let body;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) throw new Error('너무 김');
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: '요청을 읽을 수 없어요.' }, { status: 400 });
  }
  const { status, json } = await respond(body, address);
  return Response.json(json, { status });
}
