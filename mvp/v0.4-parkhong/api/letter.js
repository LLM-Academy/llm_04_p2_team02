// 공문 사진 풀이 주소 /api/letter. 키는 LETTER_GEMINI_API_KEY를 쓰고, 없으면 GEMINI_API_KEY를 같이 쓴다.
import { createHandler } from '../letter/src/handle.js';

const handle = createHandler();

export default { fetch: (request) => handle(request) };
