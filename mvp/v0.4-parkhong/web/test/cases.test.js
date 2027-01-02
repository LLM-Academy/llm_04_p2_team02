// 옮긴 규칙이 앱의 정답 40개와 같은 답을 내는지 대조한다. (app/test/rules_match_test.dart를 옮김)
// 정답(cases.json)은 박홍 님의 조건 고르기 시안을 2026-12-29로 돌려 뽑은 것이다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, tagsOf } from '../public/rules/answers.js';
import { makeCatalog } from '../public/rules/catalog.js';
import { Result } from '../public/rules/result.js';
import { day, ids, readData, readFixture } from './helpers.js';

const today = day(2026, 12, 29);
// 시안을 뽑은 뒤에 원문을 다시 확인해 고친 자료는, 고치기 전의 것으로 되돌려서 규칙만 대조한다.
const before = (file, list) => {
  const old = new Map(readFixture(file).map((s) => [s.id, s]));
  return list.map((s) => old.get(s.id) ?? s);
};
const { closed, ...guide } = readData('guide');
const catalog = makeCatalog({ youth: before('before_fix', readData('youth')), senior: before('before_fix_senior', readData('senior')), guide });

function answersOf({ kid, none, ...json }) {
  const [kidYear, kidMonth] = kid?.split('-').map(Number) ?? [null, null];
  return new Answers({ ...json, kidYear, kidMonth, noFamily: none });
}

// 정답에 적힌 칸 이름으로 바꾼다.
const plain = (x) => ({
  id: x.id, f: x.field, name: x.name, short: x.short, icon: x.icon, v: x.verdict, yes: x.yes, ask: x.ask,
  get: x.get, when: x.when, quote: x.quote, url: x.url, src: x.source, amt: x.amount, tag: x.tag, pay: x.pay, fund: x.fund,
  g: x.group, who: x.who, near: Number(x.elsewhere), open: Number(x.open), end: Number(x.endsSoon(today)), loan: x.loan, month: x.month,
});

// 12월 31일에 팀 표에 맞춰 글을 고친 가족 지원 (life.js)
const FIXED = {
  '임신 1회 100만 원 바우처': '임신 1회 100만 원 바우처. 쌍둥이 이상은 더 줌',
  '2026년 하반기는 7/28~9/30. 내년 모집은 확인 필요': '2026년 하반기는 7/28~9/30. 2027년 모집은 확인 필요',
  '병원에 함께 가 줌. 이용료를 나중에 돌려줌': '병원에 함께 가 줌. 하루 6시간, 한 해 5번까지 이용료를 나중에 돌려줌',
};

// 시안을 뽑은 뒤 앱에서 일부러 바꾼 곳
function expected(x, a) {
  const want = { ...x };
  if (x.url) want.url = x.url.replace('www.광주아이키움.kr', 'www.xn--hc0by27bu6atul3dc6t.kr');
  // 모시는 부모님이 다른 곳에 산다고 골랐으면, "부모와 따로 사나요?"를 다시 묻지 않는다.
  if (a.has('parent') && a.pick.parentSame === 'no' && ['a5', 'a30'].includes(x.id)) {
    want.yes = [...x.yes, '부모님과 따로 삽니다.'];
    want.ask = x.ask
      .filter((t) => t !== '부모와 따로 살고 있나요?')
      .map((t) => (t === '부모와 따로 살고, 주 28시간 이상 일하나요?' ? '주 28시간 이상 일하나요?' : t));
  }
  // 부모님 나이를 모르면 나이가 맞다고 하지 않고 물어본다. (v0.3)
  if (x.id[0] === 'c' && a.parentAge === null && x.yes) {
    const aged = /^만 (\d+)세 이상입니다\.$|^(\d+)년까지 태어난 사람에 들어갑니다\.$/, [found, min, year] = want.yes.map((t) => aged.exec(t)).find(Boolean) ?? [];
    if (found) Object.assign(want, { v: 'check', yes: want.yes.filter((t) => t !== found), ask: [min ? `만 ${min}세가 넘으셨나요?` : `${year}년까지 태어나셨나요?`, ...want.ask] });
  }
  // 확정하는 말로 읽히지 않게 바꿨다. (v0.3)
  if (x.yes) want.yes = want.yes.map((t) => t.replace(/이 받을 수 있습니다\.$/, '을 위한 지원입니다.'));
  for (const key of ['get', 'when']) if (key in x) want[key] = FIXED[x[key]] ?? x[key];
  if (x.id === 'b5' && a.gu === '광산구') Object.assign(want, { v: 'check', ask: ['맞벌이, 다자녀, 한부모처럼 아이를 돌보기 어려운 가정인가요?'] });
  // 이미 끝난 지원은 "곧 끝나는 지원"에 넣지 않는다.
  if (x.open === 0 && 'end' in x) want.end = 0;
  return want;
}

const cases = readFixture('cases');

test('정답은 40개다', () => assert.equal(cases.length, 40));

for (const [i, c] of cases.entries()) {
  test(`상황 ${i + 1}: ${c.tags.join(', ')}`, () => {
    const a = answersOf(c.answers), r = new Result(a, catalog, today);
    // 19세 미만에게는 보증료 지원(a6)을 권하지 않는다. (v0.3)
    const young = a.age < 19, unknownParent = a.has('parent') && a.parentAge === null;
    // 본인이 만 64세면 1961년생일 수 있어 독감과 폐렴구균 접종(d17, d18)이 확인할 것으로 나온다. (v0.3)
    const maybe = a.age === 64, items = c.items.filter((x) => !young || x.id !== 'a6');
    const added = maybe ? ['d17', 'd18'] : [], supports = r.supports.filter((x) => !added.includes(x.id));
    assert.deepEqual(ids(r.supports).filter((id) => added.includes(id)), added, '더한 지원');
    assert.deepEqual(ids(supports), ids(items), '지원');
    for (const [k, x] of items.entries()) {
      // 정답의 대부분은 주요 칸(판정, 맞는 조건, 확인할 것 등)만 적혀 있어, 적힌 칸만 비교한다.
      const got = plain(supports[k]);
      assert.deepEqual(Object.fromEntries(Object.keys(x).map((key) => [key, got[key]])), expected(x, a), x.id);
    }
    assert.deepEqual(tagsOf(a), c.tags, '소개');
    if (young || maybe || unknownParent) return; // 지원이나 판정이 달라져 아래의 비율과 순서가 정답과 달라진다.
    assert.deepEqual(r.rank.map((x) => [x.field, x.percent, x.why, x.bySituation]), c.rank, '비율');
    assert.deepEqual(r.recommended.map((x) => x.field), c.rec, '추천');
    assert.deepEqual(r.others, c.others, '다른 분야');
    for (const [field, want] of Object.entries(c.fields)) {
      // 광산구 병원동행(b5)은 확인할 것이 생겨 순서가 뒤로 간다.
      const moved = field === 'family' && a.gu === '광산구' && want.includes('b5'), got = ids(r.inField(field));
      assert.deepEqual(moved ? got.sort() : got, moved ? [...want].sort() : want, field);
    }
  });
}
