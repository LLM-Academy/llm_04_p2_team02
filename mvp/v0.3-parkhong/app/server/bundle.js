// 앱을 웹으로 만든 폴더에 AI 서버를 함께 넣는다. 그 폴더를 버셀 프로젝트에 끌어다 놓으면 앱과 서버가 한곳에 올라간다.
//   node server/bundle.js build/web
// 버셀은 맨 위 api 폴더의 파일을 서버로 돌린다. package.json 없이도 되게 이름을 .mjs로 바꾼다. 밑줄로 시작하는 폴더는 주소가 생기지 않는다.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), out = process.argv[2];
if (!out || !existsSync(join(out, 'index.html'))) {
  console.error('앱을 웹으로 만든 폴더를 적어 주세요. 예: node server/bundle.js build/web');
  process.exit(1);
}
const asModule = (text) => text.replace(/(from '\.[^']*)\.js'/g, "$1.mjs'");
mkdirSync(join(out, 'api', '_lib'), { recursive: true });
for (const file of readdirSync(join(here, 'src'))) {
  writeFileSync(join(out, 'api', '_lib', file.replace(/\.js$/, '.mjs')), asModule(readFileSync(join(here, 'src', file), 'utf8')));
}
writeFileSync(join(out, 'api', 'review.mjs'), asModule(readFileSync(join(here, 'api', 'review.js'), 'utf8')).replace("'../src/", "'./_lib/"));
copyFileSync(join(here, 'web.vercel.json'), join(out, 'vercel.json'));
console.log(`${out}에 AI 서버를 넣었습니다: api/review.mjs`);
