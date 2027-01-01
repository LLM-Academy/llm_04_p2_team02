// 타일 메인화면의 규칙을 앱에서 뽑은 정답(tiles.json, 2026년 12월 30일, 내 계획이 빈 상태)과 견준다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { Plan } from '../public/rules/plan.js';
import { Result } from '../public/rules/result.js';
import { briefOf, countText, etcItems, halfRow, homeState, planHome, planItems, planState, tapOf } from '../public/rules/tiles.js';
import { catalog, day, ids, readFixture } from './helpers.js';

const TODAY = day(2026, 12, 30);
const answersOf = ({ kid, none, ...json }) => {
  const [kidYear, kidMonth] = kid?.split('-').map(Number) ?? [null, null];
  return new Answers({ ...json, kidYear, kidMonth, noFamily: none });
};
const people = [...EXAMPLES.map(({ make }) => make()), ...readFixture('cases').map((c) => answersOf(c.answers))];
const wants = JSON.parse(readFileSync(new URL('tiles.json', import.meta.url), 'utf8'));
const stateOf = (answers, plan = new Plan(), now = TODAY, done) => homeState(new Result(answers, catalog, now, { keep: plan.ids }), plan, done);
const tilesOf = (s, cols) => planHome(s, cols).tiles.map((t) => ({ key: t.key, cell: t.cell, tap: tapOf(s, t) }));

test('정답이 43가지 모두 있다', () => assert.deepEqual([people.length, wants.length], [43, 43]));

for (const [i, want] of wants.entries()) {
  test(`타일 ${i + 1}. ${want.who}`, () => {
    const s = stateOf(people[i]), fields = planHome(s, 6).tiles.filter((t) => t.kind === 'field').map((t) => t.key);
    assert.deepEqual(s.pick && { id: s.pick.item.id, label: s.pick.label, reason: s.pick.reason }, want.today, '오늘의 추천');
    assert.deepEqual(etcItems(s).map(({ name, note }) => ({ name, note })), want.etc, '그 외');
    assert.deepEqual(tilesOf(s, 6), want.cols6, '6칸');
    assert.deepEqual(tilesOf(s, 4), want.cols4, '4칸');
    const text = Object.fromEntries(fields.map((f) => {
      const { label, value } = briefOf(s, f);
      return [f, f === 'today' ? { label, value } : { label, value, cells: ids(s.r.inField(f)) }];
    }));
    assert.deepEqual(text, want.text, '글');
  });
}

const [jisu, yujin, hyunwoo] = EXAMPLES;
const planned = (make, moves, now = TODAY) => {
  const plan = new Plan(), r = new Result(make(), catalog, now);
  for (const [id, stage, since] of moves) plan.move(r.find(id), stage, since ?? now, catalog.version);
  return stateOf(make(), plan, now);
};

test('진행 중인 지원이 있으면 오늘의 추천 대신 내 계획이 맨 위에 온다', () => {
  const s = planned(jisu.make, [['a3', 'picked'], ['a6', 'picked']]);
  assert.equal(planHome(s, 6).tiles[0].key, 'plan');
  assert.deepEqual([briefOf(s, 'plan').label, briefOf(s, 'plan').value, countText(s, 'plan')], ['다음 할 일 · 오늘', '전월세 계약 상담 물어보기', '2건']);
  assert.deepEqual(planItems(s).map(([x]) => x.id), ['a3', 'a6']);
  assert.equal(planState(s, s.r.find('a3')), '오늘');
});

test('받거나 다음으로 미룬 것만 있으면 오늘의 추천이 나오고, 담았던 지원은 다시 추천하지 않는다', () => {
  const s = planned(jisu.make, [['a3', 'done']]);
  assert.deepEqual([s.top, s.pick.item.id !== 'a3'], ['today', true]);
});

test('오늘 확인할 것이 있으면 그것부터 적는다', () => {
  const s = planned(jisu.make, [['a6', 'picked', day(2026, 12, 20)], ['a3', 'picked', day(2026, 12, 29)]]);
  assert.match(briefOf(s, 'plan').label, /^오늘 확인할 것 \d건$/);
});

test('건수: 할 일, 모두 몇 건, 몇 건', () => {
  const count = (make, field, done) => countText(stateOf(make(), new Plan(), TODAY, done), field);
  assert.equal(count(jisu.make, 'home'), '할 일 4');
  assert.equal(count(jisu.make, 'home', new Set(['0-0'])), '할 일 3');
  assert.equal(count(yujin.make, 'family'), '8건');
  assert.equal(count(hyunwoo.make, 'senior'), '모두 29건');
});

test('마친 할 일은 건너뛰고 다음 할 일을 적는다', () => {
  const home = (done) => briefOf(stateOf(jisu.make(), new Plan(), TODAY, new Set(done)), 'home').value;
  assert.notEqual(home(['0-0']), home([]));
  assert.equal(home(['0-0', '0-1', '0-2', '0-3']), '이번 단계 할 일을 모두 마쳤어요');
});

test('곧 끝나는 것이 없는 날에도 오늘의 추천이 있고, 확정하는 말을 쓰지 않는다', () => {
  for (let n = 0; n < 60; n += 1) {
    for (const { make } of EXAMPLES) {
      const s = stateOf(make(), new Plan(), new Date(2027, 0, 1 + n));
      assert.ok(s.pick, `${n}일`);
      assert.doesNotMatch([s.pick.label, s.pick.reason, ...planHome(s, 6).tiles.filter((t) => t.kind === 'field').flatMap((t) => Object.values(briefOf(s, t.key)).filter((v) => typeof v === 'string'))].join(), /받을 수 있|대상(입니다|이에요)/);
    }
  }
});

test('눕힌 폰에서는 타일을 가르지 않는 줄에서 나눈다', () => {
  for (const answers of people) {
    const home = planHome(stateOf(answers), 6), half = halfRow(home);
    assert.ok(half > 0 && half < home.rows);
    assert.ok(home.tiles.every(({ cell: [, y, , h] }) => y > half || y + h - 1 <= half));
  }
  assert.equal(halfRow({ rows: 2, tiles: [{ cell: [1, 1, 6, 2] }] }), 0);
});
