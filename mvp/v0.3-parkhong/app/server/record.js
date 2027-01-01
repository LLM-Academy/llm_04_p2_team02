// 배포한 서버에 예시 인물 세 명을 여러 번 물어보고, 사람이 확인할 표를 만든다. AI가 얼마나 맞는지는 사람이 이 표에 적는다.
//   node server/record.js https://gwangju-app-3.vercel.app/api/review 5 > docs/qa/ai-기록.md
import { readFileSync } from 'node:fs';
import { findProblem, readInput } from './src/review.js';

const [url, times = '5', gap = '7000'] = process.argv.slice(2);
if (!url) {
  console.error('서버 주소를 적어 주세요. 예: node server/record.js https://주소/api/review 5');
  process.exit(1);
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const rows = [], picked = {};
let ok = 0, total = 0, longest = 0;
for (const [file, who] of [['jisu', '지수'], ['yujin', '유진'], ['hyunwoo', '현우']]) {
  const body = readFileSync(new URL(`./examples/${file}.json`, import.meta.url), 'utf8'), input = readInput(JSON.parse(body));
  const name = (id) => input.supports.find((s) => s.id === id)?.name ?? id;
  picked[who] = {};
  for (let i = 1; i <= Number(times); i++) {
    if (total++) await wait(Number(gap)); // 서버는 한 곳에서 1분에 10번까지 받는다
    const start = Date.now();
    let result, cells, asks = '';
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(20_000) });
      const got = await res.json(), answer = res.ok ? got : null, problem = answer ? findProblem(input, answer) : `${res.status} ${got.cause ?? got.error}`;
      asks = res.headers.get('server-timing') ?? '';
      result = problem ?? '통과';
      cells = answer && !problem ? answer.first.map(({ id, reason }) => [name(id), reason]) : [];
    } catch (error) {
      [result, cells] = [error.name === 'TimeoutError' ? '시간 초과' : '연결 실패', []];
    }
    const seconds = (Date.now() - start) / 1000;
    longest = Math.max(longest, seconds);
    if (result === '통과') ok++;
    console.error(`${who} ${i}: ${result} ${seconds.toFixed(1)}초 ${asks}`);
    for (const [n] of cells) picked[who][n] = (picked[who][n] ?? 0) + 1;
    if (!cells.length) rows.push(`| ${who} | ${i} | - | - | ${result} | ${seconds.toFixed(1)} | | |`);
    cells.forEach(([n, reason], k) => rows.push(`| ${k ? '' : who} | ${k ? '' : i} | ${k + 1}. ${n} | ${reason.replaceAll('|', '/')} | ${k ? '' : result} | ${k ? '' : seconds.toFixed(1)} | | |`));
  }
}
const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
console.log(`# AI가 고른 지원 확인 기록 (${day})

- 예시 인물 세 명(가상 인물)으로 ${times}번씩, 모두 ${total}번 물었습니다. 답은 AI가 쓴 그대로입니다.
- 자동 검사 통과: ${total}번 중 ${ok}번. 가장 오래 걸린 답: ${longest.toFixed(1)}초
- 자동 검사는 목록에 없는 지원, 자료에 없는 숫자, "받을 수 있어요" 같은 확정하는 말, 링크, 끝나는 날과 조건을 틀리게 말한 것만 봅니다. **이유가 맞는 말인지는 사람이 봐야 합니다.**
- 확인하는 법: 공고나 팀 표를 보고 "이유가 맞나"에 예, 아니요를 적습니다. 아니요이면 옆에 까닭을 씁니다.

## 얼마나 같은 답을 하나

${Object.entries(picked).map(([who, all]) => `- ${who}: ${Object.entries(all).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} ${c}번`).join(', ')}`).join('\n')}

## 답과 사람 확인

| 인물 | 회차 | 고른 지원 | AI가 쓴 이유 | 자동 검사 | 초 | 이유가 맞나 | 확인한 사람, 까닭 |
|---|---|---|---|---|---|---|---|
${rows.join('\n')}`);
