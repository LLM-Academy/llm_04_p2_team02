// 주소마다 어느 폴더의 파일을 보여줄지. 자료, 그림, 글꼴은 이미 있는 것을 함께 써서 두 벌이 되지 않게 한다.
import { fileURLToPath } from 'node:url';

const folder = (path) => fileURLToPath(new URL(path, import.meta.url));

export const MOUNTS = [
  { prefix: '/data/', dir: folder('../app/assets/data') }, // 지원 자료 (박홍 님 앱)
  { prefix: '/images/', dir: folder('../app/assets/images') }, // 수달 그림 (박홍 님 앱)
  { prefix: '/fonts/', dir: folder('../chat/public/fonts') }, // Pretendard (챗봇)
  { prefix: '/chat/', dir: folder('../chat/public') }, // 채팅 화면 (챗봇)
  { prefix: '/', dir: folder('./public') },
];
