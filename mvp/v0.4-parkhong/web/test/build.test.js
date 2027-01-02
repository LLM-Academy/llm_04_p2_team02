// 버셀에 올릴 폴더에 필요한 파일이 모두 있고, 올리면 안 되는 것은 없는지.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { build } from '../build.js';

const out = mkdtempSync(join(tmpdir(), 'gwangcle-'));
const read = (path) => readFileSync(join(out, path), 'utf8');
before(() => build(out));
after(() => rmSync(out, { recursive: true, force: true }));

test('앱과 채팅 화면이 쓰는 파일이 모두 들어간다', () => {
  for (const [page, style, base] of [['index.html', 'style.css', 'http://x/'], ['chat/index.html', 'chat/style.css', 'http://x/chat/']]) {
    const html = read(page), found = [...html.matchAll(/(?:src|href)="([^"#]+)"/g), ...read(style).matchAll(/url\(([^)]+)\)/g)];
    assert.ok(found.length > 3, page);
    for (const [, url] of found) {
      const { pathname } = new URL(url, base);
      assert.ok(existsSync(join(out, pathname.endsWith('/') ? `${pathname}index.html` : pathname)), `${page}: ${url}`);
    }
  }
  for (const name of ['youth', 'senior', 'extra', 'guide', 'meta']) assert.ok(existsSync(join(out, `data/${name}.json`)), name);
});

test('앱의 자바스크립트가 부르는 파일도 모두 들어간다', () => {
  const seen = new Set(), visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    for (const [, next] of read(path).matchAll(/from '(\.[^']+)'/g)) visit(new URL(next, `http://x/${path}`).pathname.slice(1));
  };
  visit('app.js');
  assert.ok(seen.size > 15);
});

test('/chat으로 열어도 채팅 화면의 파일을 찾는다', () => {
  assert.match(read('chat/index.html'), /<head>\s*<base href="\/chat\/">/);
});

test('서버 코드, 키, 정답표는 들어가지 않는다', () => {
  const files = readdirSync(out, { recursive: true }).map((f) => f.replaceAll('\\', '/'));
  for (const file of files) assert.doesNotMatch(file, /(^|\/)(\.env|server\.js|build\.js|answers\.csv|policies|node_modules|test)/, file);
});
