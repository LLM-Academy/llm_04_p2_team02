// 공문 풀이 화면의 규칙: 마감일 고르기, 달력 파일, 비슷한 지원 찾기, 언어마다 빠진 글이 없는지, 목소리 고르기.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LANGS } from '../../letter/src/translate.js';
import { ASKS, CARDS, REPLIES, extraOf } from '../public/letter/cards.js';
import { UI, guessLang } from '../public/letter/langs.js';
import { calendarFile, leftText, linesOf, longDate, nextDeadline, related, sharpness, BLURRY } from '../public/letter/sheet.js';
import { voiceFor } from '../public/letter/speak.js';
import { fileFor } from '../server.js';
import { catalog, day } from './helpers.js';

const X = { title: '이사비 안내', text: '청년 이사비 지원 안내', summary: ['안내예요.'], todo: [], who: [], money: [], miss: [], unread: [], words: [], bring: [{ name: '신분증', easy: '', quote: '신분증' }],
  dates: [{ what: '행사', quote: '1월 3일', date: '2027-01-03', deadline: false }, { what: '마감', quote: '1월 22일까지', date: '2027-01-22', deadline: true }, { what: '1차', quote: '1월 2일까지', date: '2027-01-02', deadline: true }] };

test('남은 마감일 가운데 가장 가까운 것을 고르고, 모두 지났으면 마지막 것을 고른다', () => {
  assert.equal(nextDeadline(X, day(2027, 1, 1)).date, '2027-01-02');
  assert.equal(nextDeadline(X, day(2027, 1, 3)).date, '2027-01-22');
  assert.equal(nextDeadline(X, day(2027, 2, 1)).date, '2027-01-22');
  assert.equal(nextDeadline({ dates: [{ date: '', deadline: true }] }, day(2027, 1, 1)), null);
  assert.deepEqual([day(2027, 1, 1), day(2027, 1, 22), day(2027, 1, 23)].map((d) => leftText('2027-01-22', d)), ['D-21', '오늘', '지났어요']);
});

test('달력 파일은 그날 하루짜리이고, 글이 달력의 다른 칸으로 새지 않는다', () => {
  const file = calendarFile('안내\nEND:VEVENT, 둘; 셋', { what: '마감', date: '2027-01-31', quote: '1월 31일까지' }, new Date('2027-01-01T00:00:00Z'));
  assert.match(file, /DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201/);
  assert.equal(file.match(/^END:VEVENT/gm).length, 1);
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
});

test('번역할 줄은 비거나 겹치지 않는다', () => {
  const lines = linesOf(X);
  assert.ok(lines.every(Boolean) && new Set(lines).size === lines.length && lines.includes('신분증'));
});

test('이름이 공문에 나오는 지원만 비슷한 지원으로 보여준다', () => {
  const all = [...catalog.youth, ...catalog.extra], [first] = all.filter((s) => s.name.replace(/\([^)]*\)/g, '').length > 8);
  assert.ok(related({ title: first.name, text: `안내\n${first.name}\n끝` }, all).some((s) => s.name === first.name));
  assert.deepEqual(related({ title: '과태료 부과 사전통지서', text: '주정차 금지구역 과태료 자진 납부' }, all), []);
});

test('언어마다 모든 글이 있고, 서버가 번역하는 언어와 같다', () => {
  assert.deepEqual(Object.keys(UI).filter((l) => l !== 'ko').sort(), Object.keys(LANGS).sort());
  for (const [lang, texts] of Object.entries(UI)) {
    for (const key of Object.keys(UI.ko)) assert.ok(texts[key], `${lang} ${key}`);
    assert.equal(Object.keys(texts).includes('undefined'), false, lang);
    if (lang !== 'ko') assert.match(longDate('2027-01-22', lang), /2027/, lang);
  }
});

test('기기의 언어로 시작하고, 없는 언어면 한국어로 시작한다', () => {
  assert.deepEqual([['vi-VN'], ['fil-PH'], ['zh-Hans-CN'], ['fr-FR', 'en'], []].map((l) => guessLang(l)), ['vi', 'tl', 'zh', 'ko', 'ko']);
});

test('목소리는 그 언어의 것만 쓰고, 기기 안의 것을 먼저 고른다', () => {
  const voices = [{ lang: 'zh-CN', localService: false }, { lang: 'zh_CN', localService: true }, { lang: 'zh-TW', localService: true }, { lang: 'tl-PH', localService: true }];
  assert.equal(voiceFor('zh-CN', voices), voices[1]);
  assert.equal(voiceFor('fil-PH', voices), voices[3]);
  assert.equal(voiceFor('km-KH', voices), null);
});

test('연습용 공문 사진이 있고, 사진과 결과를 저장하는 코드가 없다', () => {
  assert.ok(existsSync(fileFor('/letter/sample.jpg')));
  for (const name of ['screen', 'cards', 'photo', 'sheet', 'speak', 'langs']) assert.doesNotMatch(readFileSync(fileFor(`/letter/${name}.js`), 'utf8'), /localStorage|sessionStorage|indexedDB|document\.cookie/);
});

test('또렷한 글자와 흐린 글자를 가린다', () => {
  // 세로줄 무늬. soft가 클수록 밝기가 천천히 바뀐다.
  const stripes = (soft) => {
    const width = 200, height = 40, data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i += 1) data.fill(Math.min(240, Math.max(20, 130 + Math.sin((i % width) / 6) * 900 / soft)), i * 4, i * 4 + 3);
    return { data, width, height };
  };
  assert.ok(sharpness(stripes(1)) > BLURRY);
  const flat = { data: new Uint8ClampedArray(200 * 40 * 4).fill(200), width: 200, height: 40 };
  assert.ok(sharpness(flat) < BLURRY);
});

test('창구 카드는 언어마다 모든 문장이 있고, 상담 번호가 그대로다', () => {
  assert.deepEqual(Object.keys(CARDS).sort(), Object.keys(UI).sort());
  for (const [lang, texts] of Object.entries(CARDS)) {
    for (const key of ['name', 'mine', 'staff', ...ASKS, ...REPLIES]) assert.ok(texts[key], `${lang} ${key}`);
    assert.ok(!('undefined' in texts) && texts.interpreter.includes('1577-1366'), lang);
  }
  assert.deepEqual([extraOf('why', X), extraOf('papers', X), extraOf('pay', X)], [['이사비 안내'], ['신분증'], []]);
});
