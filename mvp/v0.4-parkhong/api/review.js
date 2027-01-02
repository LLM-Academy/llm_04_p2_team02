// AI 추천 주소 /api/review. 서버 코드는 박홍 님 앱의 것(app/server)을 그대로 쓴다. 여기에 복사해 두지 않는다.
// 키는 REVIEW_GEMINI_API_KEY를 쓴다. 없으면 채팅의 GEMINI_API_KEY를 같이 쓴다. (GEMINI_API_KEY는 늘 있어야 한다)
import { askJson } from '../app/server/src/gemini.js';
import { createHandler } from '../app/server/src/handle.js';

const handle = createHandler({
  ask: (question) => askJson({ ...question, apiKey: process.env.REVIEW_GEMINI_API_KEY || process.env.GEMINI_API_KEY }),
});

export default { fetch: (request) => handle(request) };
