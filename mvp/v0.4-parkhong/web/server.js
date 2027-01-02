// 내 컴퓨터에서 화면을 볼 때만 쓰는 서버. 이 컴퓨터에서만 접속할 수 있다. 실행: npm start
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { POST } from '../api/chat.js';
import letter from '../api/letter.js';
import review from '../api/review.js';
import { MOUNTS } from './mounts.js';

// vercel.json과 같아야 한다. wasm은 휴대폰 안에서 글자를 읽는 프로그램(letter/ocr)에 필요하다.
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'";
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.gz': 'application/gzip',
};

// 주소에 맞는 파일의 자리. 정해 둔 폴더 밖이거나 보여줄 종류가 아니면 null.
export function fileFor(url) {
  let path;
  try {
    path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (path === '/' || path === '/chat/') path += 'index.html';
  const { prefix, dir } = MOUNTS.find((mount) => path.startsWith(mount.prefix));
  const file = join(dir, path.slice(prefix.length));
  return relative(dir, file).startsWith('..') || !TYPES[extname(file)] ? null : file;
}

// 버셀이 하는 것처럼 api 폴더의 파일을 부른다.
const API = {
  '/api/chat': (request) => (request.method === 'POST' ? POST(request) : new Response(null, { status: 405 })),
  '/api/review': (request) => review.fetch(request),
  '/api/letter': (request) => letter.fetch(request),
};

async function callApi(req, res) {
  const headers = new Headers({ ...req.headers, 'x-real-ip': req.socket.remoteAddress });
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Readable.toWeb(req);
  const answer = await API[req.url](new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body, duplex: 'half' }));
  res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(Buffer.from(await answer.arrayBuffer()));
}

export const server = createServer(async (req, res) => {
  // 채팅 화면은 파일을 상대 주소로 찾으므로 끝에 /가 있어야 한다. # 뒤의 나이와 구는 브라우저가 그대로 옮긴다.
  if (req.url === '/chat') {
    res.writeHead(302, { location: '/chat/' }).end();
    return;
  }
  if (Object.hasOwn(API, req.url)) {
    await callApi(req, res);
    return;
  }
  const file = fileFor(req.url);
  try {
    if (!file) throw new Error('없는 주소');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)], 'content-security-policy': CSP, 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('찾을 수 없어요.');
  }
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // Gemini 키는 chat/.env에 있을 때만 읽는다. 없으면 채팅은 예시 질문만 답하고, 추천은 규칙이 고른다.
  const env = fileURLToPath(new URL('../chat/.env', import.meta.url));
  if (existsSync(env)) process.loadEnvFile(env);
  const port = Number(process.env.PORT) || 3200;
  server.listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} 에서 열렸습니다.`));
}
