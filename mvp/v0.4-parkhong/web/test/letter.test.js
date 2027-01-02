// 공문 풀이 화면의 규칙: 마감일 고르기, 달력 파일, 비슷한 지원 찾기, 언어마다 빠진 글이 없는지, 목소리 고르기.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LANGS } from '../../letter/src/translate.js';
import { ASKS, CARDS, REPLIES, extraOf } from '../public/letter/cards.js';
import { CENTERS, hoursOf } from '../public/letter/centers.js';
import { HELP } from '../public/letter/help.js';
import { emailsIn, isEmail, mailLink, withEmail } from '../public/letter/mail.js';
import { UI, guessLang } from '../public/letter/langs.js';
import { alarmsFor, calendarFile, leftText, linesOf, longDate, nextDeadline, related, shareText, sharpness, BLURRY } from '../public/letter/sheet.js';
import { voiceFor } from '../public/letter/speak.js';
import { supportText } from '../public/letter/write.js';
import { clear, readEmail, writeEmail } from '../public/store.js';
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
  const file = calendarFile('안내\nEND:VEVENT, 둘; 셋', { what: '마감', date: '2027-01-31', quote: '1월 31일까지' }, { now: new Date('2027-01-01T00:00:00Z'), before: [3, 1, 0] });
  assert.deepEqual(file.match(/TRIGGER.*(?=\r)/g), ['TRIGGER:-PT63H', 'TRIGGER:-PT15H', 'TRIGGER:PT9H']);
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
    for (const key of Object.keys(HELP.ko)) { assert.ok(HELP[lang][key], `${lang} ${key}`); assert.ok(!(key in texts), key); }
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
  for (const name of ['screen', 'cards', 'photo', 'sheet', 'speak', 'langs', 'api', 'ask', 'talk', 'write', 'share', 'center', 'mail', 'reply']) assert.doesNotMatch(readFileSync(fileFor(`/letter/${name}.js`), 'utf8'), /localStorage|sessionStorage|indexedDB|document\.cookie/);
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

test('이미 지난 알림은 고를 수 없다', () => {
  const at = (date, hour) => { const t = day(2027, 1, date); t.setHours(hour); return alarmsFor('2027-01-22', t); };
  assert.deepEqual([at(1, 0), at(19, 10), at(21, 10), at(22, 10)], [[3, 1, 0], [1, 0], [0], []]);
});

test('보낼 요약에는 챙길 것만 있고 종이의 글 전체는 없다', () => {
  const x = { ...X, from: '누리구청', must: 'choice', text: '종이 전체의 글', todo: [{ text: '신청서를 내요.' }], phones: [{ who: '담당', number: '062-000-0123' }] };
  const word = (key) => UI.ko[key] ?? HELP.ko[key], out = shareText(x, { lang: 'ko', made: {}, today: day(2027, 1, 3), word });
  for (const text of ['이사비 안내', '2027년 1월 22일', '1월 22일까지', '신청서를 내요.', '신분증', '062-000-0123']) assert.ok(out.includes(text), text);
  assert.ok(!out.includes(x.text) && !out.includes('undefined'));
  assert.ok(shareText(x, { lang: 'vi', made: { 신분증: 'Căn cước' }, today: day(2027, 1, 3), word }).includes('- Căn cước'));
});

test('주민센터는 5개 구 96곳이고, 주소와 전화번호가 그 구의 것이다', () => {
  const prefix = { 동구: '062-608-', 서구: '062-350-', 남구: '062-607-', 북구: '062-410-', 광산구: '062-960-' };
  assert.deepEqual(Object.keys(CENTERS).sort(), Object.keys(prefix).sort());
  assert.equal(Object.values(CENTERS).flat().length, 96);
  for (const [gu, list] of Object.entries(CENTERS)) for (const [dong, address, phone] of list) {
    assert.ok(address.startsWith(`${gu} `) && phone.startsWith(prefix[gu]) && /^[\d-]{12}$/.test(phone), `${gu} ${dong}`);
  }
});

test('주민센터 운영 시간은 96곳 모두 그 구의 공식 근거가 있고, 조례에 없는 주말은 지어내지 않는다', () => {
  const byOrdinance = [];
  for (const [gu, list] of Object.entries(CENTERS)) for (const [dong] of list) {
    const hours = hoursOf(gu, dong);
    assert.ok(hours.text.includes('09:00~18:00') && hours.from.startsWith(gu) && /^https:\/\/www\.(law|gwangsan)\.go\.kr\//.test(hours.url), `${gu} ${dong}`);
    if (!hours.url.includes('law.go.kr')) continue;
    byOrdinance.push(dong);
    assert.ok(!/평일|주말/.test(hours.text) && /주말.*전화/.test(hours.ask), `${gu} ${dong}`);
  }
  assert.equal(byOrdinance.length, 76);
  assert.match(hoursOf('광산구', '비아동').text, /다를 수 있음/);
  assert.equal(hoursOf('없는 구', '없는 동'), undefined);
});

test('지원 문의 글에는 지원 자료만 보내고 내 답은 넣지 않는다', () => {
  const text = supportText({ name: '월세 지원', get: '월 20만 원', when: '상시', quote: '', yes: ['만 29세입니다.'] });
  assert.equal(text, '월세 지원\n내용: 월 20만 원\n신청: 상시');
});

test('보낼 이메일은 글에 적힌 것만 찾고, 메일 주소의 다른 칸으로 새지 않는다', () => {
  assert.deepEqual(emailsIn('문의: youth@nuri.example.kr, 팩스 062-000-0000. youth@nuri.example.kr'), ['youth@nuri.example.kr']);
  assert.deepEqual(['a@b.kr', 'a@b', 'a b@c.kr', 'a@b.kr?cc=x@y.kr', ''].map(isEmail), [true, false, false, false, false]);
  const link = new URL(mailLink('a@b.kr', '제목 & 둘', '첫 줄\n&cc=x@y.kr'));
  assert.deepEqual([link.pathname, [...link.searchParams.keys()], link.searchParams.get('body')], ['a@b.kr', ['subject', 'body'], '첫 줄\r\n&cc=x@y.kr']);
  assert.equal(withEmail(withEmail('글', 'a@b.kr'), ''), '글');
});

test('이메일은 등록할 때만 저장하고, 모두 지우면 함께 지운다', () => {
  const kept = new Map(), storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  assert.equal(readEmail(storage), '');
  writeEmail('a@b.kr', storage);
  assert.equal(readEmail(storage), 'a@b.kr');
  clear(storage);
  assert.equal(kept.size, 0);
});
