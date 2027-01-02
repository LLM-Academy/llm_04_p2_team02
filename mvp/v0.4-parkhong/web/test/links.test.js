// 지원의 링크 이름: 공고가 아닌 것을 공고라고 부르지 않는지
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { linkOf } from '../public/rules/links.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const data = (name) => Object.values(JSON.parse(read(`../../app/assets/data/${name}.json`))).flat().filter((x) => x?.url);
const supports = ['youth', 'senior', 'extra'].flatMap(data), events = JSON.parse(read('../../app/assets/data/guide.json')).events;
const at = (url, more) => linkOf({ url, open: true, ...more });

test('자료에 있는 모든 링크가 무엇인지 표에 적혀 있다', () => {
  assert.equal(supports.length, 158);
  assert.deepEqual([...supports, ...events].filter((x) => !at(x.url).kind).map((x) => x.url), []);
});

test('규칙 안에 적은 지원의 링크도 표에 있다', () => {
  const life = read('../public/rules/life.js');
  for (const url of life.match(/https?:\/\/[^'"`\s]+/g)) assert.ok(at(url).kind, url);
});

test('기사와 안내 글은 자료에 적힌 출처와 같고, 기관이 쓴 글이 아니라고 알린다', () => {
  for (const x of supports.filter((x) => x.id !== 111)) { // 111번은 자료에 공식과 민간이 함께 적혀 있다
    const link = at(x.url), source = x.level ?? x.source ?? '';
    assert.equal({ article: '기사', blog: '안내 글' }[link.kind] ?? '', source, x.url);
    assert.equal(link.official, !source, x.url);
    if (source) assert.match(link.note, /기관이 쓴 글이 아니에요/);
  }
});

test('비공식 정보 누리집을 공식처럼 부르지 않고, 빈 주소가 없다', () => {
  assert.equal(at('https://modoo.business/round3').official, false);
  for (const x of supports) assert.doesNotMatch(x.url, /(menuId|mid|pblancId|seqNo|policyId)=(&|$)/);
});

test('공고가 아닌 것을 공고라고 부르지 않는다', () => {
  const called = supports.filter((x) => at(x.url).title.includes('공고')).map((x) => new URL(x.url).hostname.replace(/^www\./, ''));
  assert.deepEqual([...new Set(called)].sort(), ['bizinfo.go.kr', 'eminwon.bukgu.gwangju.kr', 'eminwon.namgu.gwangju.kr', 'gjtp.or.kr', 'gwangsan.go.kr', 'khug.or.kr', 'seogu.gwangju.kr']);
  assert.equal(at('https://artmuse.gwangju.go.kr').title, '누리집 첫 화면 보기');
  assert.equal(at('https://모르는곳.kr/a').title, '연결된 곳 보기');
  assert.equal(at('https://gwangju.go.kr.example.com/').kind, ''); // 비슷하게 만든 주소
});

test('접수가 끝난 지원의 공고는 지난 공고라고 알린다', () => {
  const url = 'https://www.gjtp.or.kr/home/business.cs?act=view&bsnssId=2116';
  assert.match(at(url, { open: false }).note, /지난 공고/);
  assert.equal(at(url).note, '');
  assert.equal(at(url, { open: false, soon: true }).note, '');
});

test('화면의 옛 이름이 남아 있지 않다', () => {
  for (const file of readdirSync(new URL('../public/', import.meta.url)).filter((f) => f.endsWith('.js'))) assert.doesNotMatch(read(`../public/${file}`), /신청 안내 열기|공식 안내 보기/);
});

test('링크 줄의 그림은 앱 안의 것만 쓰고, 다른 누리집의 그림을 불러오지 않는다', () => {
  for (const file of ['results.js', 'rules/links.js', 'style.css']) assert.doesNotMatch(read(`../public/${file}`), /(src: [`']|url\(['"]?)https?:|attachFiles|getImageFile\S*\.(jpg|png)/);
});
