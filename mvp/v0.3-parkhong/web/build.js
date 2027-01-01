// 버셀에 올릴 화면을 한 폴더(mvp/v0.3-parkhong/dist)로 모은다. 버셀이 배포할 때 실행한다. 실행: npm run build
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MOUNTS } from './mounts.js';

export async function build(out) {
  await rm(out, { recursive: true, force: true });
  for (const { prefix, dir } of MOUNTS) await cp(dir, join(out, prefix), { recursive: true });
  // 채팅 화면은 파일을 상대 주소로 찾는다. 주소 끝에 /가 없는 /chat으로 열어도 찾을 수 있게 기준을 적는다.
  const page = join(out, 'chat/index.html');
  await writeFile(page, (await readFile(page, 'utf8')).replace('<head>', '<head>\n  <base href="/chat/">'));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const out = fileURLToPath(new URL('../dist', import.meta.url));
  await build(out);
  console.log(`${out}에 모았습니다.`);
}
