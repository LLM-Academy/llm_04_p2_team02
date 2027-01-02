// PLAN.md 10장의 예시 질문을 실제 AI로 돌려 기대 결과와 맞는지 확인한다.
import { ask } from '../src/ask.js';
import { newState } from '../src/chat.js';
import { ageText } from '../src/present.js';

const HOUSING = ['월세', '전세', '주택구입', '임대주택', '기숙사', '이사·중개비', '주거환경'];
const inGwangju = ({ policy }) => policy.region.some((region) => region === '전국' || region === '광주' || region.startsWith('광주 '));
const fitsAge = (age) => ({ policy }) => policy.ageStatus !== 'limited' || (age >= (policy.ageMin ?? 0) && age <= (policy.ageMax ?? 999));
const found = (answer) => answer.type === 'results' && answer.items.length > 0 && answer.items.every(inGwangju);

const CASES = [
  { turns: ['광주광역시에서 살려고 해, 27살이야'], check: (a) => found(a) && a.items.every(fitsAge(27)) && a.items.every(({ policy }) => policy.tags.some((tag) => HOUSING.includes(tag))) },
  { turns: ['광주에서 살려고 해'], check: (a) => found(a) && a.followUp && a.state.age === null },
  { turns: ['광주광역시 월세 지원 있어?'], check: (a) => found(a) && a.followUp && a.state.age === null },
  { turns: ['광주광역시 사는 50살인데 취업 지원 있어?'], check: (a) => found(a) && a.items.every(fitsAge(50)) },
  { turns: ['오늘 날씨 어때?'], check: (a) => a.type === 'notice' },
  // 이어지는 대화
  { turns: ['내가 북구에 사는데 관련 정책을 알려줘', '월세', '25살'], check: (a) => found(a) && !a.followUp && a.state.district === '북구' && a.state.age === 25 },
  { turns: ['광주에서 살려고 해', '27살'], check: (a) => found(a) && a.state.age === 27 },
  { turns: ['월세 지원 있어?', '나이는 말하기 싫어'], check: (a) => a.type === 'notice' && a.text.startsWith('괜찮아요') },
  { turns: ['광주 북구 사는 스물다섯인데 방값이 너무 부담돼'], check: (a) => found(a) && a.state.tags.includes('월세') && a.state.age === 25 && a.items.every(({ policy }) => !policy.region.every((r) => r.includes(' ') && r !== '광주 북구')) },
  // 광주 밖
  { turns: ['부산 사는 25살인데 월세 지원 있어?'], check: (a) => a.type === 'notice' && a.text.includes('광주광역시에 살거나') },
  { turns: ['경기도 광주시 사는데 월세 지원 있어?'], check: (a) => a.type === 'notice' && a.text.includes('광주광역시에 살거나') },
  { turns: ['서울 사는데 광주로 이사 가려고 해. 30살이야'], check: (a) => found(a) && a.state.age === 30 },
];

// 무료 한도가 1분에 15번이라 일부만 돌릴 수 있게 한다: npm run examples -- 1 2 3
const only = process.argv.slice(2).map(Number);
const picked = CASES.map((item, index) => ({ ...item, index })).filter(({ index }) => !only.length || only.includes(index + 1));
const results = await Promise.all(picked.map(async ({ turns, check, index }) => {
  const lines = [];
  let state = newState();
  let answer;
  try {
    for (const message of turns) {
      const start = Date.now();
      answer = await ask(message, state);
      state = answer.state;
      const { district, elsewhere, age, tags } = answer.found;
      lines.push(`나: ${message}`, `  [챗봇1] 구 ${district ?? '-'}${elsewhere ? ' (광주 밖)' : ''} | 나이 ${age ?? '-'} | 태그 ${tags.join(', ') || '-'} (${Date.now() - start}ms)`, `  챗봇: ${answer.text}`);
      for (const { policy, onlyFor, unknown } of answer.items ?? []) {
        lines.push(`    - ${policy.id} ${policy.title} | ${onlyFor ?? policy.region.join(', ')} | 나이 ${ageText(policy)} | ${policy.tags.join(', ')} | 확인 필요: ${unknown.join(', ') || '없음'}`);
      }
      if (answer.followUp) lines.push(`  챗봇: ${answer.followUp}`);
      if (answer.total > answer.items?.length) lines.push(`    (전체 ${answer.total}개 중 ${answer.items.length}개)`);
    }
    return { ok: check(answer), text: `${index + 1}. ${check(answer) ? '통과' : '실패'}\n${lines.join('\n')}` };
  } catch (error) {
    return { ok: false, text: `${index + 1}. 오류: ${error.message}\n${lines.join('\n')}` };
  }
}));
console.log(results.map(({ text }) => text).join('\n\n'));
console.log(`\n${results.filter(({ ok }) => ok).length}/${results.length} 통과`);
if (results.some(({ ok }) => !ok)) process.exitCode = 1;
