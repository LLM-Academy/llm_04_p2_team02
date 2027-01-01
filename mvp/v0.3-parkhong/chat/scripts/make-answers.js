// 빈 정답표를 만든다. AI 결과나 온통청년의 값은 넣지 않는다. 이미 있으면 덮어쓰지 않는다.
import { readFile, writeFile } from 'node:fs/promises';
import { COLUMNS, toCsv } from '../src/answers.js';

const policies = JSON.parse(await readFile(new URL('../data/policies.source.json', import.meta.url), 'utf8'));
const rows = policies.map((policy) => [policy.id, policy.title, policy.source.url, '', '', '', '']);
try {
  await writeFile(new URL('../data/answers.csv', import.meta.url), toCsv([COLUMNS, ...rows]), { flag: 'wx' });
  console.log(`빈 정답표를 만들었습니다: data/answers.csv (${rows.length}개)`);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('data/answers.csv가 이미 있어서 그대로 두었습니다.');
  process.exitCode = 1;
}
