// 찾아갈 곳과 지도. 자료와 종이에 적힌 곳만 나오고, 갈 곳이 없으면 나오지 않는지
import assert from 'node:assert/strict';
import test from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { MAPS, letterPlaces, placesOf } from '../public/rules/places.js';
import { Result } from '../public/rules/result.js';
import { catalog, day } from './helpers.js';

const a = EXAMPLES[2].make(), r = new Result(a, catalog, day(2027, 1, 1)); // 북구, 어머니와 함께
const names = (x, who = a) => placesOf(x, who).places.map((p) => p.name);
const item = (when, more) => ({ id: 'a1', field: 'money', open: true, when, get: '', ...more });
const paper = (text, from = '') => letterPlaces({ text, from, fake: false });

test('자료의 문화 행사는 장소가 확인된 것만 지도가 나온다', () => {
  assert.deepEqual(Object.fromEntries(r.culture.map((x) => [x.id, names(x)[0]])), {
    e1: '국립아시아문화전당', e2: '국립아시아문화전당', e3: '광주시립미술관', e4: '하정웅미술관', e5: '광주예술의전당', e6: '광주예술의전당', e7: '광주예술의전당', e8: undefined,
  });
});

test('보건소와 구청은 사는 구의 것으로, 구가 적혀 있으면 그 구의 것으로', () => {
  assert.deepEqual(names(item('상시 · 보건소, 지정 병원 · 1339')), ['북구보건소']);
  assert.deepEqual(names(item('행정복지센터, 서구보건소, 정부24')), ['서구보건소']);
  assert.deepEqual(names(item('12월 31일까지 광산구청 방문, 이메일')), ['광산구청']);
  assert.equal(placesOf(item('주민센터, 복지로에서 신청'), a).center, true);
});

test('부모님을 위한 지원은 부모님이 사는 구로 찾는다', () => {
  const far = new Answers({ age: 39, parentAge: 72, family: ['parent'], pick: { gu: '북구', parentSame: 'no', parentGu: '남구' } });
  const x = item('상시 · 보건소 · 1339', { id: 'c18' });
  assert.deepEqual(names(x, far), ['남구보건소']);
  far.pick.parentGu = '광주 밖';
  assert.deepEqual(names(x, far), []);
});

test('온라인이나 전화로만 하는 것, 접수가 끝난 것에는 붙이지 않는다', () => {
  for (const when of ['소상공인24에서 신청', '상시 · ARS 1523 · 02-580-0570', '출산일부터 1년 안에 고용24에서 신청', '180일 이내. 건강보험공단 1577-1000']) {
    assert.deepEqual(placesOf(item(when), a), { places: [], center: false, gu: '북구' }, when);
  }
  assert.deepEqual(names(item('구청 방문', { open: false })), []);
});

test('주소를 확인하지 못한 곳은 주소를 비우고 이름으로 찾는다', () => {
  const [north] = placesOf(item('구청에서 신청'), a).places, [west] = placesOf(item('서구청에 확인'), a).places;
  assert.deepEqual([north.address, north.query], ['', '광주 북구청']);
  assert.equal(west.address, '광주 서구 경열로 33');
});

test('종이에 적힌 찾아갈 곳의 주소만 쓴다', () => {
  assert.deepEqual(paper('교육 장소: 광주광역시 서구 연습로 200 가족센터 3층').map((p) => [p.name, p.address]), [['가족센터', '광주광역시 서구 연습로 200']]);
  assert.deepEqual(paper('61000 광주광역시 광산구 모의대로 45\n모의아파트 203동 704호\n이모의 귀하'), []); // 받는 사람의 주소
  assert.deepEqual(paper('주소\t[개인정보]\n방문 접수'), []);
});

test('주소가 없으면 보낸 기관의 이름으로 찾고, 다른 도시와 헷갈리는 구청은 광주일 때만', () => {
  assert.deepEqual(paper('광주광역시 북구에서 알립니다', '광주광역시 북구청 교통과').map((p) => p.query), ['광주 북구청']);
  assert.deepEqual(paper('주차 위반 과태료 안내', '북구청장'), []);
  assert.deepEqual(paper('경기도 광주시에서 알립니다', '남구청'), []);
  assert.deepEqual(paper('안내드립니다', '교통과'), []); // 이름만으로는 어디인지 모르는 곳
});

test('가짜일 수 있는 글과 연습용 공문에는 지도를 붙이지 않는다', () => {
  assert.deepEqual(letterPlaces({ text: '광주 북구', from: '북구청', fake: true }), []);
  assert.deepEqual(paper('연습용 가상 공문 · 실제 기관이 아닙니다', '누리구청'), []);
});

test('식당 지점의 위치를 모르면 구청은 물어볼 곳이라고 알린다', () => {
  assert.match(placesOf(item('평일 11~14시 · 지점 방문 · 서구청 (번호 확인 필요)'), a).places[0].note, /물어볼 곳/);
});

test('지도 주소는 카카오맵과 네이버지도로 열리고 찾는 말만 들어간다', () => {
  assert.deepEqual(MAPS.map(([, link]) => decodeURIComponent(link('광주 북구청'))), ['https://map.kakao.com/?q=광주 북구청', 'https://map.naver.com/p/search/광주 북구청']);
});
