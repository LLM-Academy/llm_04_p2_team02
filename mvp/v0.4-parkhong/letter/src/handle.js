// 공문 풀이 주소 /api/letter. { images } 를 받으면 읽어 정리하고, { lang, lines } 를 받으면 번역하고, { question, text } 를 받으면 그 글에서 답을 찾고, { want, text } 를 받으면 문의 글을 쓰고, { reply } 를 받으면 기관의 답변을 쉽게 푼다.
// 받은 사진과 글은 저장하지도 기록하지도 않는다.
import { isAllowed } from '../../app/server/src/handle.js';
import { createLimiter } from '../../app/server/src/limit.js';
import { MAX_QUESTION, MAX_TEXT, answer } from './answer.js';
import { askJson } from './gemini.js';
import { readLetter, readText } from './read.js';
import { LANGS, MAX_CHARS, MAX_LINES, translate } from './translate.js';
import { MAX_WANT, write } from './write.js';

const MAX_BYTES = 4_300_000; // 버셀이 받는 가장 큰 요청이 4.5MB
export const MAX_IMAGES = 3;
const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/; // base64로 적은 JPEG의 앞부분

const isImages = (x) => Array.isArray(x) && x.length > 0 && x.length <= MAX_IMAGES && x.every((i) => typeof i === 'string' && JPEG.test(i));
const isLines = (x) => Array.isArray(x) && x.length > 0 && x.length <= MAX_LINES && x.every((l) => typeof l === 'string' && l.trim()) && x.join('').length <= MAX_CHARS;
const isText = (x, most) => typeof x === 'string' && x.trim() !== '' && x.length <= most;

// 받은 것이 무엇인지 보고 할 일을 고른다. 모양이 다르면 null.
function jobFor(body) {
  if (isImages(body?.images)) return (ask) => readLetter(body.images, ask);
  if (Object.hasOwn(LANGS, body?.lang ?? '') && isLines(body.lines)) return async (ask) => ({ lines: await translate(body.lines, body.lang, ask) });
  if (isText(body?.reply, MAX_TEXT)) return (ask) => readText(body.reply, ask);
  if (isText(body?.question, MAX_QUESTION) && isText(body.text, MAX_TEXT)) return (ask) => answer(body, ask);
  if (isText(body?.want, MAX_WANT) && isText(body.text, MAX_TEXT)) return (ask) => write(body, ask);
  return null;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export function createHandler({ ask = askJson, pause = wait, allow = createLimiter(10), key = () => process.env.LETTER_GEMINI_API_KEY || process.env.GEMINI_API_KEY } = {}) {
  return async function handle(request) {
    const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
    const fail = (status, error) => Response.json({ error }, { status, headers });
    if (!isAllowed(request.headers.get('origin'), [request.headers.get('host'), new URL(request.url).host])) return fail(403, 'origin');
    if (request.method !== 'POST') return fail(405, 'method');
    if (Number(request.headers.get('content-length')) > MAX_BYTES) return fail(413, 'big');

    let body = null;
    try {
      const text = await request.text();
      if (text.length > MAX_BYTES) return fail(413, 'big');
      body = JSON.parse(text);
    } catch {
      // 읽을 수 없는 요청
    }
    const job = jobFor(body);
    if (!job) return fail(400, 'shape');
    const apiKey = key();
    if (!apiKey) return fail(503, 'key');
    if (!allow(request.headers.get('x-real-ip') ?? '알 수 없음')) return fail(429, 'busy');

    // 붐비거나 답의 모양이 틀리면 다른 모델에 다시 묻는다. 모두 합쳐 55초를 넘기지 않는다(vercel.json의 60초).
    const until = Date.now() + 55_000;
    let last;
    for (let turn = 0; turn < 4 && until - Date.now() > 5_000; turn += 1) {
      if (turn > 1) await pause(1500);
      const once = (question) => ask({ ...question, apiKey, turn, timeoutMs: Math.min(27_000, until - Date.now()) });
      try {
        return Response.json(await job(once), { headers });
      } catch (error) {
        last = error;
        console.error('공문 풀이 실패:', error.name === 'TimeoutError' ? '시간 초과' : error.message);
        if ([400, 401, 403].includes(error.status)) break;
      }
    }
    return fail(last.status === 429 ? 429 : 502, last.status === 429 ? 'busy' : 'ai');
  };
}
