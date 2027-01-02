import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, decode, parseAge, parseCsv, readAnswer, toCsv } from '../src/answers.js';

const TAGS = ['월세', '전세', '대출'];
const row = (over = {}) => ({ 번호: 'P001', 지역: '', 태그: '', 나이: '', ...over });
const policy = (over = {}) => ({
  region: ['광주', '전남'], tags: ['전세', '대출'], ageStatus: 'limited', ageMin: 19, ageMax: 34,
  fieldSource: { age: 'source' }, ...over,
});

test('CSV로 쓴 것을 그대로 다시 읽는다', () => {
  const csv = toCsv([['번호', '태그'], ['P001', '월세, 전세'], ['P002', '따옴표 "안"']]);
  assert.deepEqual(parseCsv(csv), [{ 번호: 'P001', 태그: '월세, 전세' }, { 번호: 'P002', 태그: '따옴표 "안"' }]);
});

test('엑셀이 CP949로 저장해도 한글을 읽는다', () => {
  assert.equal(decode(Buffer.from([0xbf, 0xf9, 0xbc, 0xbc])), '월세');
});

test('나이를 여러 방식으로 써도 같은 값으로 읽는다', () => {
  assert.deepEqual(['19~39', '만 19세 ~ 만 39세', '~34', '0~34', '19~', '제한 없음', '모름'].map(parseAge),
    ['19~39', '19~39', '~34', '~34', '19~', '제한없음', '모름']);
  assert.deepEqual(['청년', '39', '~'].map(parseAge), [null, null, null]);
});

test('빈 칸은 비교하지 않고, 순서가 달라도 같은 태그로 본다', () => {
  const results = compare(policy(), readAnswer(row({ 태그: '대출, 전세' }), TAGS));
  assert.deepEqual(results.map(({ field, ok }) => [field, ok]), [['태그', true]]);
});

test('태그가 하나라도 다르면 틀린 것으로 본다', () => {
  assert.equal(compare(policy(), readAnswer(row({ 태그: '전세' }), TAGS))[0].ok, false);
});

test('목록에 없는 태그와 읽을 수 없는 나이를 알려준다', () => {
  assert.equal(readAnswer(row({ 태그: '방값', 나이: '청년' }), TAGS).errors.length, 2);
});

test('나이 값의 출처를 구분한다', () => {
  const answer = readAnswer(row({ 나이: '모름' }), TAGS);
  const [result] = compare(policy({ ageStatus: 'unknown', fieldSource: { age: null } }), answer);
  assert.deepEqual([result.source, result.ok], ['챗봇2', true]);
});
