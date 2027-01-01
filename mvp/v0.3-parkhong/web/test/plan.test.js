// 내 계획: 물어볼 날, 다음 할 일, 저장. "앱과 같은 값" 부분은 앱의 검사(progress_test.dart)에서 옮겼다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMPLES } from '../public/rules/answers.js';
import { Plan, STAGE, changesOf, checksOf, choicesOf, conflictText, conflictsIn, dDay, dateHint, dueOf, nextOpening, nextText, nextUp, planLine, questionOf, questionText } from '../public/rules/plan.js';
import { Result } from '../public/rules/result.js';
import { Support } from '../public/rules/support.js';
import { daysBetween } from '../public/rules/util.js';
import { catalog, day, ids } from './helpers.js';

const JAN8 = day(2027, 1, 8);
const made = (values) => new Support({ id: 'a1', field: 'money', name: '가상 지원', short: '가상', icon: 'coin', verdict: 'ok', get: '', when: '', url: '', ...values });
const at = (stage, values) => ({ stage, since: JAN8, on: null, seen: null, asked: false, data: null, ...values });
// 1월 며칠에 무엇을 묻는지. 2월이면 이어서 센다.
const days = (x, p) => checksOf(x, p).map((c) => [daysBetween(day(2026, 12, 31), c.on), c.kind]);
const resultOf = (who, now) => new Result(EXAMPLES[who].make(), catalog, now);

// ── 앱과 같은 값 ──

test('신청하다 깜빡했을 때: 3일 뒤, 마감 3일 전과 하루 전과 당일, 마감 다음 날에 묻는다', () => {
  const x = made({ endsOn: day(2027, 1, 18) }), p = at('applying');
  assert.deepEqual(days(x, p), [[11, 'finish'], [15, 'finish'], [15, 'endsSoon'], [17, 'endsSoon'], [18, 'endsSoon'], [19, 'missed']]);
  const ask = (date, q = p) => {
    const today = day(2027, 1, date), kind = questionOf(x, q, today);
    return kind && questionText(kind, x, q, today);
  };
  assert.equal(ask(10), null);
  assert.equal(ask(11), '신청하던 지원이에요. 끝내셨나요?');
  assert.equal(ask(15), '3일 남았어요. 이어서 해 볼까요?');
  assert.equal(ask(17), '내일 끝나요. 이어서 해 볼까요?');
  assert.equal(ask(18), '오늘 끝나요. 신청하셨나요?');
  assert.equal(ask(25), '1월 18일에 끝났어요. 신청하셨나요?'); // 답할 때까지 남아 있음
  const answered = { ...p, seen: day(2027, 1, 11) }; // "아직이에요"라고 답하면 다음 날짜까지 묻지 않음
  assert.equal(ask(12, answered), null);
  assert.ok(ask(15, answered));
});

test('마감이 지난 지원을 다시 담으면 지난번 마감일은 쓰지 않는다', () => {
  const x = made({ endsOn: day(2027, 1, 5) }), p = at('applying');
  assert.equal(dueOf(x, p), null);
  assert.equal(nextText(x, p, day(2027, 1, 12)), '신청 끝내기');
  assert.deepEqual(days(x, p), [[11, 'finish'], [15, 'finish']]);
});

test('마감일이 없으면 3일 뒤와 7일 뒤에만 묻고, 받은 지원은 묻지 않는다', () => {
  assert.deepEqual(days(made(), at('applying')), [[11, 'finish'], [15, 'finish']]);
  assert.deepEqual(days(made(), at('picked')), [[11, 'start'], [15, 'start']]);
  assert.deepEqual(days(made({ endsOn: day(2027, 1, 18) }), at('done')), []);
});

test('결과 발표일과 서류 기한', () => {
  assert.deepEqual(days(made(), at('waiting', { on: day(2027, 1, 20) })), [[20, 'result'], [23, 'result']]);
  assert.deepEqual(days(made(), at('waiting')), [[22, 'result'], [38, 'result']]); // 모르면 2주 뒤와 30일 뒤
  assert.deepEqual(days(made(), at('selected', { on: day(2027, 1, 20) })), [[17, 'contract'], [19, 'contract'], [20, 'contract'], [21, 'contract']]);
  assert.deepEqual(days(made(), at('selected', { on: day(2027, 1, 9) })), [[9, 'contract'], [10, 'contract']]); // 이미 지난 날은 묻지 않음
});

test('놓쳤거나 떨어진 지원은 다음에 열릴 때쯤 다시 보여준다', () => {
  const x = made({ opens: [day(2026, 1, 26), day(2026, 6, 29)] }), p = at('later');
  assert.deepEqual(nextOpening(x, JAN8), { expected: day(2027, 1, 26), last: day(2026, 1, 26) });
  assert.deepEqual(nextOpening(x, day(2027, 2, 1)).expected, day(2027, 6, 29));
  assert.deepEqual(nextOpening(x, day(2026, 12, 30)).expected, day(2027, 1, 26));
  assert.deepEqual(days(x, p), [[19, 'reopen'], [26, 'reopen']]);
  assert.equal(questionText('reopen', x, p, day(2027, 1, 19)), '2026년에는 1월 26일에 열렸어요. 새 공고가 나왔는지 확인해 보세요.');
  assert.deepEqual(checksOf(made(), p), []); // 지난 날짜를 모르면 짐작하지 않음
});

test('결과를 기다리는 지원은 접수가 끝난 뒤에도 계획에 남는다', () => {
  const plan = new Plan(), x = resultOf(1, day(2026, 12, 31)).find('b9');
  plan.move(x, 'waiting', day(2026, 12, 31), catalog.version);
  plan.edit('b9', { on: day(2027, 1, 20) });
  const { active, asking } = Plan.fromJSON(JSON.parse(JSON.stringify(plan))).groups(resultOf(1, day(2027, 1, 20)));
  assert.deepEqual([active.map(([y]) => y.id), asking.length], [['b9'], 1]);
});

// ── 화면에 적는 말 ──

test('지금 단계와 지킬 날, 다음 할 일을 적는다', () => {
  const x = made({ endsOn: day(2027, 1, 18), ask: ['소득이 얼마인가요?'] }), today = day(2027, 1, 16);
  assert.equal(planLine(x, at('picked'), today), '신청 전 · 마감 1월 18일 · D-2');
  assert.equal(planLine(x, at('waiting', { on: today }), today), '결과 기다리는 중 · 결과 발표 1월 16일 · 오늘');
  assert.equal(planLine(x, at('selected'), today), '선정됐어요');
  assert.equal(planLine(x, at('later'), today), '언제 열리는지 자료가 없어요');
  assert.deepEqual([nextText(x, at('picked'), today), nextText(x, at('picked', { asked: true }), today)], ['물어보기', '신청 시작하기']);
  assert.equal(nextText(x, at('picked'), day(2027, 1, 19)), '신청했는지 알려주기');
  assert.deepEqual([dDay(null, today), dDay(day(2027, 1, 15), today), dDay(day(2027, 2, 17), today)], ['', '', '']);
  assert.match(dateHint(x, at('waiting'), today), /1월 22일에 결과가 나왔는지 물어볼게요/);
});

test('대출은 "혜택을 받았어요"를 고르지 않고, 기다리던 지원만 "안 됐어요"라고 적는다', () => {
  const texts = (x, stage) => choicesOf(x, at(stage)).map(([, text]) => text);
  assert.ok(texts(made(), 'picked').includes('혜택을 받았어요'));
  assert.ok(!texts(made({ loan: 1 }), 'picked').includes('혜택을 받았어요'));
  assert.ok(texts(made(), 'waiting').includes('안 됐어요'));
  assert.ok(texts(made(), 'applying').includes('이번에는 못 했어요'));
});

// ── 담기, 빼기, 되돌리기 ──

test('할 일은 지킬 날이 가까운 것부터, 기다리는 것은 맨 뒤로 알린다', () => {
  const r = resultOf(0, day(2026, 12, 30)), plan = new Plan();
  for (const id of ['a20', 'a10', 'a6']) plan.move(r.find(id), 'picked', r.today, catalog.version);
  const { active } = plan.groups(r);
  assert.equal(active[0][0].id, 'a10'); // 12월 31일에 끝남
  assert.equal(nextUp(active)[0].id, 'a10');
  plan.move(r.find('a10'), 'waiting', r.today, catalog.version);
  assert.notEqual(nextUp(plan.groups(r).active)[0].id, 'a10');
});

test('단계를 옮기고 되돌리면 전과 똑같고, 처음 담은 것을 되돌리면 빠진다', () => {
  const r = resultOf(0, day(2026, 12, 30)), plan = new Plan(), x = r.find('a10');
  const empty = plan.snapshot('a10');
  plan.move(x, 'picked', r.today, 'v');
  plan.edit('a10', { asked: true });
  const before = plan.snapshot('a10'), json = JSON.stringify(plan);
  plan.move(x, 'applying', r.today, 'v');
  assert.equal(plan.of('a10').asked, false);
  plan.restore('a10', before);
  assert.equal(JSON.stringify(plan), json);
  plan.restore('a10', empty);
  assert.deepEqual(plan.ids, []);
});

test('조건이 바뀌어 목록에서 빠진 지원도 이름과 함께 남는다', () => {
  const plan = new Plan();
  plan.move(resultOf(1, day(2026, 12, 31)).find('b6'), 'applying', day(2026, 12, 31), catalog.version);
  const { active, hidden } = plan.groups(resultOf(0, day(2026, 12, 31)));
  assert.deepEqual([active.length, hidden.length, hidden[0].id], [0, 1, 'b6']);
  assert.ok(hidden[0].name.length > 1);
});

test('저장했다가 읽으면 그대로이고, 모르는 단계는 버린다', () => {
  const r = resultOf(2, day(2026, 12, 31)), plan = new Plan();
  Object.keys(STAGE).forEach((stage, i) => plan.move(r.now[i], stage, r.today, catalog.version));
  plan.edit(r.now[2].id, { on: day(2027, 1, 20) });
  plan.edit(r.now[2].id, { seen: day(2027, 1, 2) });
  const back = Plan.fromJSON(JSON.parse(JSON.stringify(plan)));
  for (const id of plan.ids) assert.deepEqual(back.snapshot(id), plan.snapshot(id));
  assert.deepEqual(Plan.fromJSON([{ id: 'a1', name: '가', stage: '없는 단계', since: '2026-12-31' }]).ids, []);
  assert.deepEqual(Plan.fromJSON(undefined).ids, []); // 내 계획이 생기기 전에 저장한 것
});

test('함께 받을 수 없는 지원을 같이 담으면 한 번만 알린다', () => {
  const r = resultOf(2, day(2026, 12, 31)), both = ['a21', 'a24'].map((id) => r.find(id));
  const pairs = conflictsIn(both);
  assert.equal(pairs.length, 1);
  assert.match(conflictText(...pairs[0]), /함께 받을 수 없어요\. 지금은 .+ 접수가 끝났어요\.$/);
  assert.deepEqual(conflictsIn([r.find('a21')]), []);
});

test('담은 뒤에 자료가 바뀐 것만 알린다', () => {
  const x = resultOf(0, day(2026, 12, 31)).find('a10'), today = day(2026, 12, 31);
  const since = { since: day(2026, 12, 30) };
  assert.deepEqual(changesOf(x, at('picked', { ...since, data: '2026-12-30.10' }), catalog, today), ['신청 시기와 방법']);
  assert.deepEqual(changesOf(x, at('picked', { ...since, data: catalog.version }), catalog, today), []); // 방금 담은 것
  assert.deepEqual(changesOf(x, at('picked', { ...since, data: '2026-12-30.10' }), catalog, day(2027, 1, 20)), []); // 2주가 지남
});

test('어떤 지원, 단계, 날에도 묻는 말과 다음 할 일에 빈칸이 없다', () => {
  for (const who of [0, 1, 2]) {
    for (const now of [day(2026, 12, 30), day(2027, 1, 4), day(2027, 3, 2)]) {
      const r = resultOf(who, now);
      for (const x of r.supports) for (const stage of Object.keys(STAGE)) for (const on of [null, now, day(2027, 1, 20)]) {
        const p = at(stage, { since: day(2026, 12, 28), on }), kind = questionOf(x, p, r.today);
        const texts = [planLine(x, p, r.today), nextText(x, p, r.today), dateHint(x, p, r.today), ...(kind ? [questionText(kind, x, p, r.today)] : [])];
        for (const text of texts) assert.doesNotMatch(text, /undefined|null|NaN|^$/, `${x.id} ${stage}`);
      }
    }
  }
  assert.ok(ids(resultOf(0, day(2026, 12, 30)).now).length > 0);
});
