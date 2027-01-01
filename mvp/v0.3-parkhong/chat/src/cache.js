import { createHash } from 'node:crypto';

// 챗봇1의 답은 "사용자의 말 + 직전 질문"이 같으면 같다. 서버가 켜져 있는 동안 기억해 AI 호출을 아낀다.
// 질문 글자를 남기지 않도록 해시만 보관한다.
const keyOf = (message, lastAsked) =>
  createHash('sha256').update(`${lastAsked ?? ''}\n${message.trim().replace(/\s+/g, ' ')}`).digest('hex');

export function remember(extract, presets = {}, max = 500) {
  const fixed = new Map(Object.entries(presets).map(([message, found]) => [keyOf(message, null), Promise.resolve(found)]));
  const recent = new Map();
  const find = (message, lastAsked) => {
    const key = keyOf(message, lastAsked);
    return fixed.get(key) ?? recent.get(key);
  };
  const run = (message, lastAsked) => {
    const known = find(message, lastAsked);
    if (known) return known;
    const key = keyOf(message, lastAsked);
    const answer = extract(message, lastAsked);
    recent.set(key, answer);
    if (recent.size > max) recent.delete(recent.keys().next().value);
    // 실패한 답은 기억하지 않는다.
    answer.catch(() => recent.delete(key));
    return answer;
  };
  run.knows = (message, lastAsked) => find(message, lastAsked) !== undefined;
  return run;
}
