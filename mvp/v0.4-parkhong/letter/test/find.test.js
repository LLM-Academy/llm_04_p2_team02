// 공문에서 개인정보를 찾는 규칙과, 표의 선을 지우는 것. 모두 지어낸 글이다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { KINDS, findPrivate } from '../../web/public/letter/find.js';
import { KIND_NAMES, TOLD } from '../../web/public/letter/found.js';
import { inkOnly } from '../../web/public/letter/ink.js';
import { UI } from '../../web/public/letter/langs.js';

// 글을 글자 폭 1, 높이 1.1로 놓는다. |는 글자 읽기가 한 낱말을 끊은 곳이다.
function lay(...texts) {
  return texts.map((text, row) => {
    const words = [];
    let x = 0;
    for (const part of text.split(/(?<=[ |])/)) {
      const word = part.replace(/[ |]$/, ''), n = [...word].length;
      if (word) words.push({ text: word, x0: x, x1: x + n, y0: row * 2, y1: row * 2 + 1.1 });
      x += n + (part.endsWith(' ') ? 0.4 : 0.05);
    }
    return words;
  });
}
// 가려진 글자들을 종류와 함께 읽는다.
function hidden(...texts) {
  const lines = lay(...texts), out = [];
  for (const { kind, boxes } of findPrivate(lines)) {
    const text = lines.flat().flatMap((w) => [...w.text].map((c, k) => ({ c, x: w.x0 + k + 0.5, y: w.y0 + 0.5 }))).filter(({ x, y }) => boxes.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)).map(({ c }) => c).join('');
    out.push(`${kind} ${text}`);
  }
  return out.sort();
}

test('표와 항목에 적힌 개인정보를 찾는다', () => {
  assert.deepEqual(hidden('성명 홍|길|동 주민|등록|번호 900101-1234567'), ['id 900101-1234567', 'name 홍길동']);
  assert.deepEqual(hidden('주소 광|주|광역시 북구 가상로 123, 101동 1502호'), ['address 광주광역시북구가상로123,101동1502호']);
  assert.deepEqual(hidden('차량번호 12가 3456 연락처 010-0000-5678'), ['car 12가3456', 'phone 010-0000-5678']);
  assert.deepEqual(hidden('입금 계좌: 모의은행 123-456-789012'), ['account 123-456-789012']);
  assert.deepEqual(hidden('생년월일: 1958년 3월 14일'), ['birth 1958년3월14일']);
});

test('봉투의 받는 사람과 주소를 찾고, 같은 이름은 어디서나 가린다', () => {
  assert.deepEqual(hidden('61000 광주광역시 광산구 모의대로 45', '모의아파트 203동 704호', '이|모|의 귀하', '이모의님의 수급자격을 확인합니다.'),
    ['address 61000광주광역시광산구모의대로45', 'address 모의아파트203동704호', 'name 이모의', 'name 이모의']);
});

test('풀이에 필요한 기관 전화, 주소, 기한, 금액은 남긴다', () => {
  assert.deepEqual(hidden('문의: 교통과 062-000-1234, 콜센터 1588-0000', '교육 장소: 광주광역시 서구 연습로 200 가족센터 3층', '납부 기한: 2027년 1월 29일까지',
    '접수: 2027. 1. 4.(월) ~ 2027. 1. 22.(금) 18:00', '납부 금액: 1,500,000원 (사전 납부 시 32,000원)', '가상초등학교 제2027-3호'), []);
});

test('항목 이름이 든 보통 문장은 가리지 않는다', () => {
  assert.deepEqual(hidden('이름과 주소를 적어 내세요.', '성명과 연락처를 적은 신청서', '학부모님 안녕하십니까?', '고객님의 신청이 확인되었습니다.', '① 신청서 1부 @ 신분증 사본 1부 @) 임대차계약서'), []);
});

test('잘못 읽힌 글자가 있어도 항목 이름으로 찾는다', () => {
  assert.deepEqual(hidden('차랑번호 12가2956'), ['car 12가2956']);
  assert.deepEqual(hidden('(예굽주: 최보기)'), ['name 최보기']);
  assert.deepEqual(hidden('신청자: 464\\64 \\1 1441'), ['name 464\\64\\11441']); // 읽지 못한 영어 이름
});

test('표의 선은 지우고 글자는 남긴다', () => {
  const width = 200, height = 60, data = new Uint8ClampedArray(width * height * 4).fill(230);
  const dot = (x, y) => data.fill(30, (y * width + x) * 4, (y * width + x) * 4 + 3);
  for (let x = 10; x < 190; x += 1) dot(x, 10); // 선
  for (let y = 25; y < 35; y += 1) dot(50, y); // 글자
  const out = inkOnly({ data, width, height }), at = (x, y) => out.data[(y * width + x) * 4];
  assert.equal(at(100, 10), 255);
  assert.equal(at(50, 30), 0);
});

test('언어마다 알리는 글과 종류 이름이 있다', () => {
  for (const code of Object.keys(UI)) {
    for (const key of ['wait', 'done', 'zero', 'none', 'fail']) assert.ok(TOLD[code]?.[key], `${code} ${key}`);
    for (const kind of KINDS) assert.ok(KIND_NAMES[code]?.[kind], `${code} ${kind}`);
  }
});

test('내 컴퓨터의 서버와 버셀의 보안 정책이 같다', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const policy = JSON.parse(read('../../vercel.json')).headers[0].headers.find((x) => x.key === 'Content-Security-Policy').value;
  assert.ok(read('../../web/server.js').includes(`"${policy}"`));
  assert.doesNotMatch(policy, /unsafe-inline|'unsafe-eval'|https?:/);
});
