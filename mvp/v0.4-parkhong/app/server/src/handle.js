import { askJson } from './gemini.js';
import { createLimiter } from './limit.js';
import { readInput, review } from './review.js';

const MAX_BYTES = 20_000; // 앱이 보내는 가장 큰 요청은 약 12KB
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// 웹에서 부를 수 있는 앱 주소인지. 폰 앱은 Origin을 보내지 않으므로 그대로 받는다.
export function isAllowed(origin, hosts) {
  const listed = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  // 앱과 서버를 한곳에 올렸으면 두 주소가 같다.
  const same = URL.canParse(origin) && new URL(origin).protocol === 'https:' && hosts.includes(new URL(origin).host);
  return !origin || same || LOCAL.test(origin) || listed.includes(origin);
}

// 요청 하나를 처리한다. 받은 내용은 저장하지도 기록하지도 않는다.
export function createHandler({ ask = askJson, allow = createLimiter() } = {}) {
  return async function handle(request) {
    const origin = request.headers.get('origin');
    if (!isAllowed(origin, [request.headers.get('host'), new URL(request.url).host])) return Response.json({ error: '허용하지 않은 주소입니다.' }, { status: 403 });

    const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', vary: 'origin', ...(origin && { 'access-control-allow-origin': origin }) };
    const fail = (status, error, cause) => Response.json({ error, cause }, { status, headers });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    }
    if (request.method !== 'POST') return fail(405, 'POST로 보내 주세요.');
    if (Number(request.headers.get('content-length')) > MAX_BYTES) return fail(413, '보낸 내용이 너무 큽니다.');

    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_BYTES) return fail(413, '보낸 내용이 너무 큽니다.');
    let input = null;
    try {
      input = readInput(JSON.parse(text));
    } catch {
      // 읽을 수 없는 JSON
    }
    if (!input) return fail(400, '보낸 내용의 모양이 맞지 않습니다.');
    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY가 없습니다.');
      return fail(503, '서버에 AI 키가 없습니다.');
    }
    // x-real-ip는 버셀이 넣어 준다.
    if (!allow(request.headers.get('x-real-ip') ?? '알 수 없음')) return fail(429, '잠시 뒤에 다시 보내 주세요.');

    // 걸린 시간만 답에 붙인다. 느릴 때 까닭을 찾는 데 쓴다.
    const times = [];
    const timed = async (question) => {
      const i = times.push('') - 1, start = Date.now();
      try {
        return await ask(question);
      } finally {
        times[i] = `;dur=${Date.now() - start}`;
        headers['server-timing'] = times.map((t, n) => `ai${n + 1}${t}`).join(', ');
      }
    };
    try {
      const answer = await review(input, timed);
      return Response.json(answer, { headers });
    } catch (error) {
      // 까닭에는 오류 번호와 이름만 있고, 받은 내용이나 키는 없다.
      const cause = error.name === 'TimeoutError' ? '시간 초과' : error.message;
      console.error('점검 실패:', cause);
      return fail(error.status === 429 ? 429 : 502, 'AI 점검을 하지 못했습니다.', cause);
    }
  };
}

export const handle = createHandler();
