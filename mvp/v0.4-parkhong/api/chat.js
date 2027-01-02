// 채팅 답변 주소 /api/chat. 버셀이 이 파일을 서버로 실행하고, 내 컴퓨터에서는 web/server.js가 부른다.
// 접속 주소(x-real-ip)는 버셀이 직접 넣은 값이라 믿을 수 있다.
import { handle } from '../chat/src/respond.js';

export const POST = (request) => handle(request, request.headers.get('x-real-ip'));
