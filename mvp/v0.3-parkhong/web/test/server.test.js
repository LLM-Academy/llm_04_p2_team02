// 정해 둔 폴더의 파일만 보여주는지, 화면이 쓰는 파일이 모두 있는지.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { once } from 'node:events';
import { relative } from 'node:path';
import { test } from 'node:test';
import { MOUNTS } from '../mounts.js';
import { fileFor, server } from '../server.js';

test('화면이 쓰는 자료, 그림, 글꼴이 있다', () => {
  const urls = ['/', '/app.js', '/rules/result.js', '/images/otter_hello.webp', '/images/otter_face.webp', ...['youth', 'senior', 'extra', 'guide', 'meta'].map((n) => `/data/${n}.json`)];
  for (const [, url] of readFileSync(fileFor('/style.css'), 'utf8').matchAll(/url\(([^)]+)\)/g)) urls.push(url);
  for (const url of urls) assert.ok(existsSync(fileFor(url)), url);
});

test('채팅 화면은 /chat/에서 열리고, 쓰는 파일이 모두 있다', () => {
  const at = (url) => new URL(url, 'http://localhost/chat/').pathname;
  const page = readFileSync(fileFor('/chat/'), 'utf8'), style = readFileSync(fileFor('/chat/style.css'), 'utf8');
  const urls = [...page.matchAll(/(?:src|href)="([^"]+)"/g), ...style.matchAll(/url\(([^)]+)\)/g)].map(([, url]) => url);
  assert.ok(urls.length > 5);
  for (const url of urls) assert.ok(existsSync(fileFor(at(url))), url);
});

test('/chat은 /chat/으로 보내고, /api/chat과 /api/review는 서버의 답을 돌려준다', async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const moved = await fetch(`${base}/chat`, { redirect: 'manual' });
    assert.deepEqual([moved.status, moved.headers.get('location')], [302, '/chat/']);
    assert.equal((await fetch(`${base}/chat/`)).status, 200);
    const ask = (body) => fetch(`${base}/api/chat`, { method: 'POST', body });
    const answer = await ask(JSON.stringify({ message: '월세 지원 있어?', state: { district: '북구', age: 27 } }));
    assert.equal(answer.status, 200);
    assert.ok((await answer.json()).items.length > 0);
    assert.equal((await ask('{')).status, 400);
    assert.equal((await fetch(`${base}/api/chat`)).status, 405);
    // AI 추천: 박홍 님 서버가 답한다. 키가 없으면 AI를 부르지 않고 503
    delete process.env.GEMINI_API_KEY;
    const example = readFileSync(new URL('../../app/server/examples/jisu.json', import.meta.url), 'utf8');
    const review = (options) => fetch(`${base}/api/review`, options);
    assert.equal((await review({ method: 'POST', body: example })).status, 503);
    assert.equal((await review({ method: 'POST', body: '{}' })).status, 400);
    assert.equal((await review({ method: 'POST', body: example, headers: { origin: 'https://evil.test' } })).status, 403);
    assert.equal((await review()).status, 405);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('챗봇의 화면이 아닌 파일은 보여주지 않는다', () => {
  for (const name of ['.env', '.env.example', 'server.js', 'data/policies.json', 'package.json']) {
    for (const url of [`/chat/${name}`, `/chat/../${name}`, `/chat/..%2f${name}`, `/chat/%2e%2e%2f${name}`, `/chat/..%5c${name}`]) {
      const file = fileFor(url);
      assert.ok(file === null || !existsSync(file) || !/[\\/]chat[\\/](?!public)/.test(file), `${url} → ${file}`);
    }
  }
});

test('폴더 밖의 파일은 보여주지 않는다', () => {
  const inside = (file) => MOUNTS.some(({ dir }) => !relative(dir, file).startsWith('..'));
  for (const up of ['..', '%2e%2e', '..%2f..', '..%5c..', '%2e%2e%5c%2e%2e']) {
    for (const url of [`/${up}/package.json`, `/data/${up}/server/package.json`, `/fonts/${up}%2fapp.js`]) {
      const file = fileFor(url);
      assert.ok(file === null || inside(file), `${url} → ${file}`);
    }
  }
});

test('정하지 않은 종류의 파일과 잘못된 주소는 보여주지 않는다', () => {
  for (const url of ['/fonts/LICENSE.txt', '/.env', '/%', '/data/']) assert.equal(fileFor(url), null, url);
});
