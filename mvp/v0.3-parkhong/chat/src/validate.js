import { bodyText } from './classify.js';

const squash = (text) => text.replace(/\s+/g, '');
const AGE_IN_TEXT = /\d{2}\s*세/;
// 소득 조건에는 숫자나 수급 자격처럼 판단할 수 있는 기준이 있어야 한다.
const INCOME_CRITERION = /\d|수급|차상위|한부모/;

// AI 답을 코드로 검사해서 정책에 합친다. 근거가 원문에 없는 값은 버리고 "확인 필요"로 둔다.
export function applyResult(policy, ai, tagNames) {
  const text = bodyText(policy);
  const flat = squash(text);
  const inText = (sentence) => Boolean(sentence?.trim()) && flat.includes(squash(sentence));

  const next = structuredClone(policy);
  const reasons = [];
  const evidence = [];

  const known = (tag) => tagNames.includes(tag);
  next.tags = [...new Set(ai.tags.filter(known))];
  next.newTags = [...new Set([...ai.newTags, ...ai.tags].filter((tag) => !known(tag)))];
  next.fieldSource = {
    age: policy.ageStatus === 'unknown' ? null : 'source',
    income: policy.incomeStatus === 'unknown' ? null : 'source',
  };

  if (policy.ageStatus === 'unknown' && ai.age && ai.age.status !== 'unknown') {
    const { min, max, othersCanApply, evidence: sentence } = ai.age;
    // 나이에 따라 혜택만 다르고 다른 나이도 받을 수 있으면 신청 제한이 아니다.
    const status = othersCanApply ? 'none' : ai.age.status;
    const hasValue = status === 'none' || min !== null || max !== null;
    if (!inText(sentence)) {
      reasons.push('나이 근거가 원문에 없음');
    } else if (!hasValue) {
      reasons.push('나이 조건이 있다고 했지만 값이 없음');
    } else {
      next.ageStatus = status;
      next.ageMin = status === 'limited' ? min : null;
      next.ageMax = status === 'limited' ? max : null;
      next.fieldSource.age = 'ai';
      evidence.push(sentence);
      if (status === 'limited' && !agesMatch(min, max, sentence)) {
        reasons.push('나이 숫자가 근거 문장과 다름');
      }
    }
  }

  if (policy.incomeStatus === 'unknown' && ai.income && ai.income.status !== 'unknown') {
    const { status, condition, evidence: sentence } = ai.income;
    if (!inText(sentence)) {
      reasons.push('소득 근거가 원문에 없음');
    } else if (status === 'limited' && !condition?.trim()) {
      reasons.push('소득 조건이 있다고 했지만 값이 없음');
    } else if (status === 'limited' && !INCOME_CRITERION.test(condition)) {
      reasons.push('소득 조건에 기준이 없음');
    } else {
      next.incomeStatus = status;
      next.incomeCondition = status === 'limited' ? condition.trim() : null;
      next.fieldSource.income = 'ai';
      evidence.push(sentence);
    }
  }

  if (next.ageStatus === 'unknown' && AGE_IN_TEXT.test(text)) {
    reasons.push('원문에 나이가 있는데 비어 있음');
  }
  if (next.tags.length === 0) reasons.push('맞는 태그가 없음');
  if (next.newTags.length > 0) reasons.push(`목록에 없는 태그: ${next.newTags.join(', ')}`);

  next.evidence = [...new Set(evidence)];
  next.needsReview = reasons.length > 0;
  next.reviewReasons = reasons;
  return next;
}

// "30세 미만"은 29, "18세 초과"는 19로 바뀌므로 그 차이는 맞는 것으로 본다.
function agesMatch(min, max, sentence) {
  const numbers = (sentence.match(/\d+/g) ?? []).map(Number);
  const minOk = min === null || numbers.includes(min) || (/초과/.test(sentence) && numbers.includes(min - 1));
  const maxOk = max === null || numbers.includes(max) || (/미만/.test(sentence) && numbers.includes(max + 1));
  return minOk && maxOk;
}
