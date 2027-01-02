// 고른 답을 이 기기의 브라우저에만 둔다. 밖으로 보내지 않는다. storage는 localStorage나 시연용 sessionStorage.
// 다문화 가족인지와 "더 고르기"의 답은 Answers.toJSON에서 빠지므로 저장되지 않는다.
import { Answers } from './rules/answers.js';
import { Plan } from './rules/plan.js';
import { FLOW, firstMissing } from './rules/steps.js';

const KEY = 'gwangcle.web.v1';
const DRAFT_KEY = 'gwangcle.web.draft.v1'; // 아직 결과를 보기 전의 답

const MAIL_KEY = 'gwangcle.web.email.v1'; // 선택 사항에 등록한 이메일. 이용자가 등록을 누를 때만 저장한다

const STEP_NAMES = new Set(FLOW.slice(1));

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
    storage.removeItem(DRAFT_KEY);
    storage.removeItem(MAIL_KEY);
  } catch (error) {
    console.warn('지우지 못함', error);
  }
}

// ── 답 받을 이메일 ──

export function readEmail(storage) {
  try {
    return storage.getItem(MAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

// 빈 글이면 지운다. 저장했으면 true.
export function writeEmail(email, storage) {
  try {
    if (email) storage.setItem(MAIL_KEY, email);
    else storage.removeItem(MAIL_KEY);
    return true;
  } catch (error) {
    console.warn('저장하지 못함', error);
    return false;
  }
}

// ── 고르다 만 답 ──

// 고르던 화면과 답을 임시로 저장한다. 생년월일처럼 저장하지 않기로 한 답은 넣지 않고, 그런 답이 있었는지만 적는다.
export function writeDraft({ answers, step, now }, storage) {
  const unsaved = Boolean(answers.birth || answers.has('multi') || answers.extra.size || Object.keys(answers.more).length);
  try {
    // 다문화 가족만 골랐으면 "가족이 없어요"로 저장하지 않고, 가족을 다시 묻게 비워 둔다.
    storage.setItem(DRAFT_KEY, JSON.stringify({ answers: { ...answers.toJSON(), noFamily: answers.noFamily }, step, unsaved, at: now.getTime() }));
  } catch (error) {
    console.warn('저장하지 못함', error);
  }
}

// { answers, step(이어서 물을 화면), unsaved, at }. 없거나 읽을 수 없거나 아직 고른 것이 없으면 null.
export function readDraft(storage) {
  try {
    const { answers: json, step, unsaved, at } = JSON.parse(storage.getItem(DRAFT_KEY));
    const answers = Answers.fromJSON(json), gap = firstMissing(answers);
    if (answers.age === null || !STEP_NAMES.has(step) || Number.isNaN(new Date(at).getTime())) return null;
    return { answers, step: gap && FLOW.indexOf(gap) < FLOW.indexOf(step) ? gap : step, unsaved: unsaved === true, at: new Date(at) };
  } catch {
    return null;
  }
}

export function clearDraft(storage) {
  try {
    storage.removeItem(DRAFT_KEY);
  } catch (error) {
    console.warn('지우지 못함', error);
  }
}
