// 사람이 고친 값을 AI 결과 위에 덮어쓴다. AI의 원래 답은 corrected.before에 남겨 정확도 계산에 쓴다.
export function applyCorrection(policy, correction) {
  const { corrected, ...rest } = policy;
  const original = { ...rest, ...corrected?.before };
  if (!correction) return original;
  const before = Object.fromEntries(Object.keys(correction.set).map((key) => [key, original[key]]));
  const fieldSource = { ...original.fieldSource, ...correction.set.fieldSource };
  const record = { reason: correction.reason, before, ...(correction.basis && { basis: correction.basis }) };
  return { ...original, ...correction.set, fieldSource, corrected: record };
}
