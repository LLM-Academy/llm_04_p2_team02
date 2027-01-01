import { handle } from '../src/handle.js';

// 버셀이 /api/review로 온 요청을 넘겨주는 곳.
export default { fetch: (request) => handle(request) };
