import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

test('앱 폴더에 넣은 서버가 package.json 없이도 돌고, 키가 들어가지 않는다', async () => {
  const out = mkdtempSync(join(tmpdir(), 'gwangcle-'));
  try {
    writeFileSync(join(out, 'index.html'), '');
    execFileSync(process.execPath, [fileURLToPath(new URL('../bundle.js', import.meta.url)), out], { env: { ...process.env, GEMINI_API_KEY: 'secret-key-value' } });
    const { default: server } = await import(pathToFileURL(join(out, 'api', 'review.mjs')));
    delete process.env.GEMINI_API_KEY;
    const body = readFileSync(new URL('../examples/jisu.json', import.meta.url), 'utf8');
    const res = await server.fetch(new Request('https://app.test/api/review', { method: 'POST', body, headers: { origin: 'https://app.test' } }));
    assert.equal(res.status, 503); // 키를 넣기 전에는 AI 키가 없다고 답한다
    const files = readdirSync(join(out, 'api', '_lib')).map((f) => readFileSync(join(out, 'api', '_lib', f), 'utf8')).join('');
    assert.ok(!files.includes('secret-key-value') && !/from '\.[^']*\.js'/.test(files));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
