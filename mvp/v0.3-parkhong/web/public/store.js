// 고른 답을 이 기기의 브라우저에만 둔다. 밖으로 보내지 않는다. storage는 localStorage나 시연용 sessionStorage.
// 다문화 가족인지와 "더 고르기"의 답은 Answers.toJSON에서 빠지므로 저장되지 않는다.
import { Answers } from './rules/answers.js';
import { Plan } from './rules/plan.js';
import { firstMissing } from './rules/steps.js';

const KEY = 'gwangcle.web.v1';

// 저장해 둔 { answers, todos, plan }. plan은 내 계획에 담은 지원. 없거나 읽을 수 없으면 null이고, 그러면 처음부터 시작한다.
export function read(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    const answers = Answers.fromJSON(saved.answers);
    return firstMissing(answers) === null ? { answers, todos: new Set(saved.todos), plan: Plan.fromJSON(saved.plan) } : null;
  } catch {
    return null;
  }
}

// 다 고른 답만 저장한다. 브라우저가 저장을 막아 두었으면 저장 없이 쓴다.
export function write({ answers, todos, plan }, storage) {
  if (firstMissing(answers) !== null) return;
  try {
    storage.setItem(KEY, JSON.stringify({ answers, todos: [...todos], plan }));
  } catch (error) {
    console.warn('저장하지 못함', error);
  }
}

export function clear(storage) {
  try {
    storage.removeItem(KEY);
  } catch (error) {
    console.warn('지우지 못함', error);
  }
}
