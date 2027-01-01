// 예시 인물 세 명으로 실제 AI를 불러 보고, 고른 지원과 이유, 걸린 시간을 보여준다.
import { readFileSync } from 'node:fs';
import { askJson } from './src/gemini.js';
import { readInput, review } from './src/review.js';

if (!process.env.GEMINI_API_KEY) {
  console.error('.env에 GEMINI_API_KEY를 넣어 주세요.');
  process.exit(1);
}

for (const [file, who] of [['jisu', '지수, 27세 직장인'], ['yujin', '유진, 35세 사장님'], ['hyunwoo', '현우, 39세 구직 중']]) {
  const input = readInput(JSON.parse(readFileSync(new URL(`./examples/${file}.json`, import.meta.url), 'utf8')));
  const start = Date.now();
  try {
    const { first } = await review(input, askJson);
    console.log(`\n${who} (${((Date.now() - start) / 1000).toFixed(1)}초)`);
    first.forEach(({ id, reason }, i) => console.log(`  ${i + 1}. ${input.supports.find((s) => s.id === id).name}: ${reason}`));
  } catch (error) {
    console.log(`\n${who}: 실패 (${error.message}). 앱에서는 규칙 점검이 나옵니다.`);
    process.exitCode = 1;
  }
}
