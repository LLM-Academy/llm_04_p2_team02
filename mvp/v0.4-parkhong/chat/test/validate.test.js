import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyText, buildSchema } from '../src/classify.js';
import { applyCorrection } from '../src/correct.js';
import { applyResult } from '../src/validate.js';

const TAGS = ['월세', '취업'];
const policy = (over = {}) => ({
  id: 'T', title: '시험용', ageMin: null, ageMax: null, ageStatus: 'unknown',
  incomeCondition: null, incomeStatus: 'unknown', tags: [], newTags: [], evidence: [],
  rawText: '최종 수정일\n태그\n#인턴\n모집대상 : 미취업 청년(19~39세)\n소득 기준 없음\n연령\n 제한없음\n혼인여부\n 제한없음\n소득\n 무관\n학력\n 제한없음',
  ...over,
});
const none = { status: 'unknown', min: null, max: null, condition: null, evidence: '' };
const ai = (over = {}) => ({ tags: ['취업'], newTags: [], age: none, income: none, ...over });
const age = (min, max, evidence, status = 'limited') => ({ status, min, max, evidence });

test('출처의 태그, 나이, 소득 칸은 AI에게 보내지 않는다', () => {
  const text = bodyText(policy());
  assert.ok(!text.includes('#인턴') && !text.includes('무관') && !text.includes('\n연령\n'));
  assert.ok(text.includes('19~39세') && text.includes('혼인여부'));
});

test('이미 있는 값은 묻지도 바꾸지도 않는다', () => {
  const source = policy({ ageStatus: 'limited', ageMin: 15, ageMax: 34, incomeStatus: 'limited', incomeCondition: '원래 값' });
  assert.deepEqual(Object.keys(buildSchema(source, TAGS).properties), ['tags', 'newTags']);
  const out = applyResult(source, ai({ age: age(19, 39, '미취업 청년(19~39세)') }), TAGS);
  assert.deepEqual([out.ageMin, out.ageMax, out.incomeCondition], [15, 34, '원래 값']);
  assert.equal(out.fieldSource.age, 'source');
});

test('빈 칸은 근거가 원문에 있으면 채운다 (띄어쓰기 차이는 무시)', () => {
  const out = applyResult(policy(), ai({ age: age(19, 39, '모집대상: 미취업 청년 (19~39세)') }), TAGS);
  assert.deepEqual([out.ageMin, out.ageMax, out.ageStatus, out.fieldSource.age], [19, 39, 'limited', 'ai']);
  assert.equal(out.needsReview, false);
});

test('근거가 원문에 없으면 버리고 검토로 표시한다', () => {
  const out = applyResult(policy(), ai({ age: age(18, 45, '만 18세~45세') }), TAGS);
  assert.deepEqual([out.ageMin, out.ageStatus, out.needsReview], [null, 'unknown', true]);
  assert.ok(out.reviewReasons.includes('나이 근거가 원문에 없음'));
});

test('나이가 근거 문장과 다르면 검토로 표시한다', () => {
  const out = applyResult(policy(), ai({ age: age(19, 34, '미취업 청년(19~39세)') }), TAGS);
  assert.ok(out.reviewReasons.includes('나이 숫자가 근거 문장과 다름'));
});

test('"30세 미만"은 29로 적어도 맞다', () => {
  const source = policy({ rawText: '만19세 ~ 30세 미만 미혼청년' });
  assert.equal(applyResult(source, ai({ age: age(19, 29, '만19세 ~ 30세 미만') }), TAGS).needsReview, false);
});

test('다른 나이도 받을 수 있으면 나이 제한이 아니다', () => {
  const source = policy({ rawText: '일반층 20%, 청년층(19~34세) 30% 환급' });
  const out = applyResult(source, ai({ age: { ...age(19, 34, '청년층(19~34세) 30%'), othersCanApply: true } }), TAGS);
  assert.deepEqual([out.ageStatus, out.ageMin, out.ageMax, out.needsReview], ['none', null, null, false]);
});

test('원문에 나이가 있는데 못 찾으면 검토로 표시한다', () => {
  assert.ok(applyResult(policy(), ai(), TAGS).reviewReasons.includes('원문에 나이가 있는데 비어 있음'));
});

test('제한 없음은 확인 필요와 구분해 저장한다', () => {
  const income = { status: 'none', condition: null, evidence: '소득 기준 없음' };
  const out = applyResult(policy(), ai({ income }), TAGS);
  assert.deepEqual([out.incomeStatus, out.incomeCondition, out.fieldSource.income], ['none', null, 'ai']);
});

test('기준이 없는 소득 조건은 버리고 검토로 표시한다', () => {
  const source = policy({ rawText: '제외: 중위소득 초과 등' });
  const income = { status: 'limited', condition: '중위소득 초과 등', evidence: '중위소득 초과 등' };
  const out = applyResult(source, ai({ income }), TAGS);
  assert.deepEqual([out.incomeStatus, out.incomeCondition, out.reviewReasons], ['unknown', null, ['소득 조건에 기준이 없음']]);
});

test('사람이 고친 값은 여러 번 적용해도 같고 AI의 원래 답을 남긴다', () => {
  const fix = { reason: '이유', set: { tags: ['월세'] } };
  const once = applyCorrection(policy({ tags: ['월세', '취업'] }), fix);
  assert.deepEqual([once.tags, once.corrected.before.tags], [['월세'], ['월세', '취업']]);
  assert.deepEqual(applyCorrection(once, fix), once);
  assert.deepEqual(applyCorrection(once, undefined).tags, ['월세', '취업']);
});

test('목록에 없는 태그는 newTags로 옮기고 검토로 표시한다', () => {
  const out = applyResult(policy(), ai({ tags: ['취업', '취업', '주거비'] }), TAGS);
  assert.deepEqual([out.tags, out.newTags, out.needsReview], [['취업'], ['주거비'], true]);
});
