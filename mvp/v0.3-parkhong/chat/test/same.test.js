// 앱(../app)에도 있는 지원은 접수 상태와 신청 안내가 앱과 같은지. 앱의 자료가 바뀌면 여기서 걸리므로, 그때 corrections.json을 고친다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { periodText } from '../src/present.js';
import { search } from '../src/search.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const policies = read('../data/policies.json'), chat = new Map(policies.map((p) => [p.id, p]));
const app = new Map([...read('../../app/assets/data/youth.json'), ...read('../../app/assets/data/extra.json')].map((x) => [x.id, x]));

// 같은 지원의 번호: 챗봇 → 앱. 이름은 비슷해도 다른 지원(P001 천원 복비, P034 스타트업센터 시설)은 넣지 않는다.
const SAME = {
  P002: 8, P003: 4, P004: 6, P006: 3, P007: 9, P008: 26, P010: 10, P011: 126, P012: 29, P013: 22,
  P015: 24, P017: 2, P019: 21, P022: 12, P024: 5, P025: 15, P037: 167, P038: 196, P040: 20,
};
// 앱에는 아직 접수 중으로 나오지만 팀 표(4번)에서 마감을 확인한 것. 앱의 자료를 고치면 여기서 지운다.
const APP_IS_LATE = [];
const DAYS = ['2026-12-30', '2026-12-31', '2027-01-04', '2027-08-01'];
const shown = (id, today) => { const { items, more } = search(policies, {}, today); return [...items, ...more].some(({ policy }) => policy.id === id); };

test('앱에서 끝난 지원은 챗봇도 찾아 주지 않는다', () => {
  for (const [id, n] of Object.entries(SAME)) {
    const x = app.get(n);
    for (const day of DAYS) {
      if (x.state === 'closed' || (x.end && x.end < day)) assert.ok(!shown(id, day), `${id} ${chat.get(id).title} ${day}`);
    }
  }
});

test('앱에서 늘 받는 지원은 챗봇도 늘 찾아 준다', () => {
  for (const [id, n] of Object.entries(SAME)) if (app.get(n).state === 'always') for (const day of DAYS) assert.ok(shown(id, day), `${id} ${day}`);
});

test('끝나는 날이나 신청 때가 있는 지원은 앱과 같은 문장을 보여준다', () => {
  for (const id of ['P006', 'P008', 'P010', 'P013', 'P037']) assert.equal(periodText(chat.get(id)), app.get(SAME[id]).when, id);
  assert.equal(periodText(chat.get('P002')), '확인 필요'); // 앱도 "접수 중인지 확인 필요"
  assert.equal(app.get(SAME.P002).state, 'ask');
});

test('수요일에만 하는 상담소는 앱처럼 12월 30일까지만 찾아 준다', () => {
  assert.deepEqual(DAYS.map((day) => shown('P006', day)), [true, false, false, false]);
});

test('앱이 늦은 지원은 챗봇이 먼저 마감으로 둔다', () => {
  for (const id of APP_IS_LATE) {
    assert.ok(!shown(id, DAYS[0]));
    assert.notEqual(app.get(SAME[id]).state, 'closed', `${id}: 앱도 고쳐졌으니 APP_IS_LATE에서 지우세요`);
  }
});
