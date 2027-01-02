// 추천: 규칙이 고른 것, AI에 보내는 내용, AI의 답 검사. 앱의 검사(review_test.dart)와 같은 값으로 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { Result } from '../public/rules/result.js';
import { SITUATIONS, aiRequest, reviewByAi, reviewByRules, situationsOf } from '../public/rules/review.js';
import { buildPrompt, findProblem, readInput } from '../../app/server/src/review.js';
import { catalog, day, ids } from './helpers.js';

const people = (now) => EXAMPLES.map(({ make }) => new Result(make(), catalog, now));
const NAMES = ['jisu', 'yujin', 'hyunwoo'];
const DEC30 = day(2026, 12, 30);
const first = (v) => ids(v.first.map(({ item }) => item));

// ── 규칙이 고른 것 ──

test('먼저 볼 세 건은 지금 살펴볼 지원에서 고르고, 한 분야로만 채우지 않는다', () => {
  for (const r of people(day(2026, 12, 29))) {
    const picks = reviewByRules(r).first.map(({ item }) => item);
    assert.equal(picks.length, 3);
    for (const x of picks) assert.ok(r.now.includes(x), x.name);
    assert.ok(new Set(picks.map((x) => x.field)).size > 1);
  }
});

test('곧 끝나는 지원은 끝나는 날을 이유에 적는다', () => {
  const [{ item, reason }] = reviewByRules(people(day(2026, 12, 29))[0]).first;
  assert.equal(item.name, '전월세 안심거래 상담소');
  assert.ok(reason.startsWith('내일 14~17시가 마지막이에요.'), reason);
});

test('함께 받을 수 없는 지원, 곧 끝나는 지원, 대출을 알려준다', () => {
  const [, yujin, hyunwoo] = people(DEC30).map((r) => reviewByRules(r).cautions);
  assert.equal(hyunwoo.length, 3);
  assert.equal(hyunwoo[0], '국민취업지원제도와 광주청년 구직활동수당은 함께 받을 수 없어요. 지금은 광주청년 구직활동수당 접수가 끝났어요.');
  assert.match(hyunwoo[1], /끝나는 지원이 \d+건 있어요\.$/);
  assert.match(hyunwoo[2], /^대출과 주택연금 \d+건은 지원금이 아니라서/);
  assert.ok(!yujin.some((t) => t.includes('함께 받을 수 없')));
});

test('대본에 적힌 대로: 직접 고른 지수에는 청년드림은행, 예시 인물에는 국민내일배움카드가 나온다', () => {
  const a = new Answers({ age: 27, noFamily: true });
  for (const [key, value] of Object.entries({ sex: 'f', live: 'no', when: 'm1', gu: '북구', job: 'work', workSame: 'yes' })) a.choose(key, value);
  const own = first(reviewByRules(new Result(a, catalog, DEC30))), example = first(reviewByRules(people(DEC30)[0]));
  assert.equal(own[0], 'a3'); // 전월세 상담소가 1번
  assert.ok(own.includes('a10') && !own.includes('a20'), own.join());
  assert.ok(example.includes('a20') && !example.includes('a10'), example.join());
});

test('이미 받은 지원과 아직 열리지 않은 지원은 추천하지 않는다', () => {
  const r = people(DEC30)[1], [top] = first(reviewByRules(r));
  assert.ok(!first(reviewByRules(r, [top])).includes(top));
  const wed = EXAMPLES[0].make();
  wed.toggleFamily('wed', true);
  for (const { item } of reviewByRules(new Result(wed, catalog, DEC30)).first) assert.ok(item.open, item.name);
});

test('어떤 조건이든 확정하는 말을 쓰지 않는다', () => {
  for (const r of people(DEC30)) {
    const v = reviewByRules(r);
    assert.doesNotMatch([...v.first.map((p) => p.reason), ...v.cautions].join(), /받을 수 있/);
  }
});

// ── AI에 보내는 내용 ──

test('보내는 내용이 앱이 보내는 것과 글자까지 같고, 서버가 읽을 수 있다', () => {
  people(DEC30).forEach((r, i) => {
    const example = JSON.parse(readFileSync(new URL(`../../app/server/examples/${NAMES[i]}.json`, import.meta.url), 'utf8'));
    const request = JSON.parse(JSON.stringify(aiRequest(r)));
    const { situations, ...rest } = request; // 고른 상황은 이 앱에서만 보낸다. Flutter 앱은 보내지 않는다.
    assert.deepEqual(rest, example, NAMES[i]);
    assert.deepEqual(readInput(request).situations, situations);
    assert.ok(readInput(request), NAMES[i]);
  });
});

test('정확한 나이, 성별, 가족의 나이, 누구를 위한 것인지는 보내지 않는다', () => {
  const [, yujin, hyunwoo] = people(DEC30);
  const wed = EXAMPLES[1].make();
  for (const who of ['wed', 'multi']) wed.toggleFamily(who, true); // "상황별 혜택"은 통째로 뺀다
  for (const r of [yujin, hyunwoo, new Result(wed, catalog, DEC30)]) {
    const request = aiRequest(r), text = JSON.stringify(request);
    assert.deepEqual(Object.keys(request), ['ageBand', 'gu', 'today', 'fields', 'situations', 'supports']);
    assert.equal(request.ageBand, '30대');
    for (const s of request.supports) for (const key of Object.keys(s)) assert.ok(['id', 'field', 'name', 'get', 'when', 'verdict', 'askCount', 'endsOn'].includes(key), key);
    assert.doesNotMatch(text, /어머니|아버지|72세|35세|39세|2026-03|결혼|다문화|"extra"/);
    assert.ok(Buffer.byteLength(text) < 12_000);
  }
});

test('직접 고른 상황만 정해진 표시로 보내고, 민감한 상황은 보내지 않는다', () => {
  assert.deepEqual(EXAMPLES.map(({ make }) => situationsOf(make())), [['work', 'moving'], ['self', 'kid'], ['seek', 'parent']]);
  const a = EXAMPLES[1].make();
  for (const who of ['preg', 'multi']) a.toggleFamily(who, true);
  for (const group of ['disability', 'fraud', 'mind', 'caring']) a.toggleExtra(group);
  a.toggleMore('single', 'yes');
  assert.deepEqual(aiRequest(new Result(a, catalog, DEC30)).situations, ['self', 'kid']);
  // 화면이 아는 표시를 서버도 모두 안다.
  const body = aiRequest(people(DEC30)[0]);
  for (const key of Object.keys(SITUATIONS)) assert.ok(readInput({ ...body, situations: [key] }), key);
});

// ── AI의 답 검사 ──

const say = (id, reason) => ({ first: [{ id, reason }] });

test('맞는 답은 순서와 이유만 바꾸고, 조심할 것과 판정은 규칙 그대로 둔다', () => {
  const [r] = people(DEC30), x = r.now[0], v = reviewByAi(r, say(x.id, '이사 전에 계약부터 살펴보면 좋아요.'));
  assert.ok(v.byAi);
  assert.equal(v.first[0].item, x);
  assert.deepEqual(v.cautions, reviewByRules(r).cautions);
});

test('어긋난 답은 통째로 쓰지 않는다', () => {
  const [r] = people(DEC30), { id } = r.now[0], good = { id, reason: '먼저 볼 만해요.' };
  assert.ok(reviewByAi(r, { first: [good] }));
  const bad = {
    '답이 없음': null, '모양이 다름': { items: [] }, '글': 'x', '빈 목록': { first: [] }, 'null이 섞임': { first: [null] },
    '네 건': { first: r.now.slice(0, 4).map((x) => ({ id: x.id, reason: '먼저 볼 만해요.' })) },
    '같은 지원을 두 번': { first: [good, good] }, '없는 지원': say('a999', '좋아요.'), '접수가 끝난 지원': say(r.closed[0].id, '좋아요.'),
    '이유가 없음': say(id, ' '), '너무 긴 이유': say(id, '좋아요 '.repeat(30)), '확정하는 말': say(id, '바로 받을 수 있어요.'),
    '자료에 없는 금액': say(id, '최대 987만 원이라 먼저 보면 좋아요.'), '링크': say(id, 'https://example.com 에서 보세요.'),
  };
  for (const [name, answer] of Object.entries(bad)) assert.equal(reviewByAi(r, answer), null, name);
});

// 2026-12-30에 배포한 AI에 물었을 때 실제로 나온 틀린 이유들이다. (박홍 님이 모음)
test('끝나는 날과 조건을 틀리게 말한 답은 쓰지 않는다', () => {
  const [jisu, yujin, hyunwoo] = people(DEC30), used = (r, id, reason) => reviewByAi(r, say(id, reason)) !== null;
  for (const [r, id, reason] of [
    [hyunwoo, 'c17', '끝나는 날이 가까우니 미리 확인해 보세요.'], [jisu, 'a10', '돈 관리를 돕는 곳이고 조건이 맞아 보여요'],
    [jisu, 'a10', '오늘 끝나는 상담이라 먼저 살펴보세요.'], [jisu, 'a3', '내일까지 상담해요.'], [jisu, 'a20', '조건이 맞아요.'],
    [yujin, 'b1', '1세는 월 십만 원을 보태 줘서 아이 키울 때 좋아요'], [yujin, 'b9', '사 십만 원 바우처를 내어 주는데 내일 끝나요'],
    [jisu, 'a20', '일자리 분야에서 도움이 돼요.'], [yujin, 'b9', '경영안정 바우처를 내일 끝나요'],
    [jisu, 'a20', '직업훈련비를 보태 줘서 급하지 않아요'], [jisu, 'a20', '직업훈련비를 보태 주니 전화로 물어보세요.'],
    [jisu, 'a3', '12월 24일에 끝나서 먼저 보면 좋아요.'],
  ]) assert.ok(!used(r, id, reason), reason);
  for (const [id, reason] of [
    ['a3', '전세사기 예방 상담을 해 주는데 오늘 끝나요. 전화로 예약해 보세요.'], ['a3', '계약 전에 전문가에게 물어볼 수 있는데 오늘 끝나요.'],
    ['a10', '돈 걱정을 상담하는 곳인데 내일 끝나요.'], ['a20', '내일배움카드는 조건이 맞아 보여 먼저 살펴보면 좋아요.'],
  ]) assert.ok(used(jisu, id, reason), reason);
});

// 1월 1일에 상황을 함께 보내고 물었을 때 실제로 나온 이유들과, 막아야 하는 이유들이다.
test('고르지 않은 상황을 짐작한 이유는 앱과 서버가 똑같이 거른다', () => {
  const [jisu, , hyunwoo] = people(DEC30);
  const both = (r, id, reason) => {
    const app = reviewByAi(r, say(id, reason)) !== null, server = findProblem(readInput(aiRequest(r)), say(id, reason)) === null;
    assert.equal(app, server, reason);
    return app;
  };
  for (const [r, id, reason] of [
    [hyunwoo, 'a20', '직업훈련비를 보태 줘서 일자리를 찾을 때 좋아요'], [hyunwoo, 'c15', '선별검사를 무료로 해 줘서 부모님을 모실 때 좋아요'],
    [jisu, 'a20', '직업훈련비를 보태 줘서 직장에 다닐 때 좋아요'],
  ]) assert.ok(both(r, id, reason), reason);
  for (const [r, id, reason] of [
    [jisu, 'a20', '직업훈련비를 보태 줘서 일자리를 찾을 때 좋아요'], [jisu, 'a20', '직업훈련비를 보태 줘서 아이를 키울 때 좋아요'],
    [hyunwoo, 'a20', '구직 중이라서 지원돼요'], [hyunwoo, 'a20', '직업훈련비를 보태 줘서 한부모에게 좋아요'], [hyunwoo, 'c15', '검사를 무료로 해 줘서 어머니께 좋아요'],
  ]) assert.ok(!both(r, id, reason), reason);
});

test('상황을 보내지 않는 앱에는 전과 같은 질문을 한다', () => {
  const { situations, ...old } = aiRequest(people(DEC30)[2]);
  assert.doesNotMatch(buildPrompt(readInput(old)), /고른 상황/);
  assert.match(buildPrompt(readInput({ ...old, situations })), /\n고른 상황: 구직 중, 부모님을 모심\n\n<목록>/);
});
