// 정답표와 챗봇2 결과를 비교한다. 채운 칸만 비교한다.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { compare, decode, parseCsv, readAnswer } from '../src/answers.js';
import { applyCorrection } from '../src/correct.js';

const GOAL = 0.9;
const file = process.argv[2] ? pathToFileURL(process.argv[2]) : new URL('../data/answers.csv', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

const tagNames = Object.keys((await readJson('../config/tags.json')).tags);
const policies = new Map((await readJson('../data/policies.json')).map((policy) => [policy.id, policy]));
const rows = parseCsv(decode(await readFile(file)));

const answers = [];
let hasError = false;
for (const row of rows) {
  const answer = readAnswer(row, tagNames);
  const policy = policies.get(row['번호']);
  if (!policy) answer.errors.push('없는 번호');
  for (const error of answer.errors) console.error(`${row['번호']}: ${error}`);
  if (answer.errors.length) hasError = true;
  else answers.push({ policy, answer });
}
if (hasError) {
  console.error('위 칸을 고친 뒤 다시 실행해 주세요.');
  process.exit(1);
}

// 사람이 고친 값은 빼고 AI의 원래 답으로 정확도를 잰다.
const original = answers.flatMap(({ policy, answer }) =>
  compare(applyCorrection(policy), answer).map((result) => ({ ...result, policy })),
);
const corrected = answers.flatMap(({ policy, answer }) => compare(policy, answer));
if (!original.length) {
  console.log('아직 채운 칸이 없습니다. data/answers.csv를 먼저 작성해 주세요.');
  process.exit(0);
}

const score = (results) => {
  const right = results.filter((result) => result.ok).length;
  return `${right}/${results.length} (${Math.round((right / results.length) * 100)}%)`;
};

console.log('항목별 정확도 (사람이 고치기 전)');
for (const field of ['지역', '태그', '나이']) {
  const results = original.filter((result) => result.field === field);
  if (!results.length) {
    console.log(`- ${field}: 채운 칸 없음`);
    continue;
  }
  const passed = results.filter((result) => result.ok).length / results.length >= GOAL;
  console.log(`- ${field}: ${score(results)} ${passed ? '목표 달성' : '목표 90% 미달'}`);
  const sources = [...new Set(results.map((result) => result.source))];
  if (sources.length > 1) {
    for (const source of sources) console.log(`    ${source} 값: ${score(results.filter((result) => result.source === source))}`);
  }
  console.log(`    고친 뒤: ${score(corrected.filter((result) => result.field === field))}`);
}

const wrong = original.filter((result) => !result.ok);
console.log(`\n틀린 사례 ${wrong.length}건`);
const show = (value) => (Array.isArray(value) ? value.join(', ') || '없음' : value);
for (const { policy, field, source, expected, actual } of wrong) {
  console.log(`- ${policy.id} ${policy.title}\n    ${field} | 정답: ${show(expected)} | ${source}: ${show(actual)}`);
}
