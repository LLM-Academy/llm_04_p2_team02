// 터미널에서 챗봇을 써 본다: npm run ask
import { createInterface } from 'node:readline/promises';
import { ask } from '../src/ask.js';
import { failText, newState } from '../src/chat.js';
import { ageText, incomeText, periodText } from '../src/present.js';

if (!process.env.GEMINI_API_KEY) {
  console.error('.env에 GEMINI_API_KEY가 없습니다.');
  process.exit(1);
}
const input = createInterface({ input: process.stdin, output: process.stdout });
let state = newState();
console.log('질문을 입력하세요. 끝내려면 빈 줄에서 Enter를 누르세요.');
for (;;) {
  const message = (await input.question('\n나: ')).trim();
  if (!message) break;
  try {
    const answer = await ask(message, state);
    state = answer.state;
    console.log(`챗봇: ${answer.text}`);
    for (const { policy, onlyFor } of answer.items ?? []) {
      console.log(`\n■ ${policy.title}${onlyFor ? ` (${onlyFor} 대상)` : ''}`);
      console.log(`  지역 ${policy.region.join(', ')} | 나이 ${ageText(policy)} | 소득 ${incomeText(policy)} | 신청 ${periodText(policy)}`);
      console.log(`  ${policy.url}`);
    }
    if (answer.followUp) console.log(`\n챗봇: ${answer.followUp}`);
  } catch (error) {
    console.log(`챗봇: ${failText(error)}`);
  }
}
input.close();
