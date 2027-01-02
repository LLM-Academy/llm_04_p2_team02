// 고른 답을 이 기기에 두는 것.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { Plan } from '../public/rules/plan.js';
import { clear, clearDraft, read, readDraft, write, writeDraft } from '../public/store.js';

function fakeStorage() {
  const data = new Map();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

test('저장한 답을 그대로 읽고, 지우면 아무것도 남지 않는다', () => {
  for (const { make } of EXAMPLES) {
    const storage = fakeStorage(), answers = make();
    answers.togglePriority('job', true);
    const plan = new Plan();
    plan.move({ id: 'a10', name: '청년드림은행' }, 'applying', new Date(2026, 11, 31), 'v');
    write({ answers, todos: new Set(['0-1']), plan }, storage);
    const saved = read(storage);
    assert.deepEqual([saved.answers, saved.todos], [answers, new Set(['0-1'])]);
    assert.deepEqual(saved.plan.snapshot('a10'), plan.snapshot('a10'));
    clear(storage);
    assert.equal(storage.data.size, 0);
    assert.equal(read(storage), null);
  }
});

test('다문화 가족과 "더 고르기"의 답은 저장하지 않는다', () => {
  const storage = fakeStorage(), answers = EXAMPLES[1].make();
  answers.toggleFamily('multi', true);
  answers.extra.add('disability');
  write({ answers, todos: new Set(), plan: new Plan() }, storage);
  assert.doesNotMatch([...storage.data.values()].join(), /multi|disability/);
  assert.deepEqual(read(storage).answers.family, ['kid']);
});

test('덜 고른 답은 저장하지 않고, 읽을 수 없는 것은 없는 것으로 본다', () => {
  const storage = fakeStorage();
  write({ answers: new Answers({ age: 27 }), todos: new Set(), plan: new Plan() }, storage);
  assert.equal(storage.data.size, 0);
  for (const text of ['{', 'null', '{}', '{"answers":{"age":27}}']) {
    assert.equal(read({ getItem: () => text }), null, text);
  }
});

test('브라우저가 저장을 막아도 멈추지 않는다', () => {
  const blocked = () => { throw new Error('막힘'); };
  const storage = { getItem: blocked, setItem: blocked, removeItem: blocked }, warn = console.warn;
  console.warn = () => {};
  try {
    write({ answers: EXAMPLES[0].make(), todos: new Set(), plan: new Plan() }, storage);
    clear(storage);
    assert.equal(read(storage), null);
  } finally {
    console.warn = warn;
  }
});

test('내 계획이 생기기 전에 저장한 것도 읽는다', () => {
  const text = JSON.stringify({ answers: EXAMPLES[0].make(), todos: [] });
  assert.deepEqual(read({ getItem: () => text }).plan.ids, []);
});

test('고르다 만 답은 멈춘 화면과 함께 임시로 저장하고, 결과를 본 답과 따로 둔다', () => {
  const storage = fakeStorage(), now = new Date(2027, 0, 1, 14);
  const answers = new Answers({ age: 27, pick: { sex: 'na', live: 'yes' } });
  writeDraft({ answers, step: 'gu', now }, storage);
  const draft = readDraft(storage);
  assert.deepEqual([draft.answers, draft.step, draft.unsaved, draft.at], [answers, 'gu', false, now]);
  assert.equal(read(storage), null);
  // 뒤쪽 화면이라고 적혀 있어도 비어 있는 질문부터 묻는다
  writeDraft({ answers, step: 'family', now }, storage);
  assert.equal(readDraft(storage).step, 'gu');
  // 선택 사항에서 멈춘 것도 기억한다
  writeDraft({ answers: EXAMPLES[2].make(), step: 'detail', now }, storage);
  assert.equal(readDraft(storage).step, 'detail');
  clearDraft(storage);
  assert.equal(readDraft(storage), null);
  writeDraft({ answers, step: 'gu', now }, storage);
  clear(storage);
  assert.equal(storage.data.size, 0);
});

test('저장하지 않기로 한 답은 임시 저장에도 넣지 않고, 있었다는 것만 적는다', () => {
  const storage = fakeStorage(), now = new Date(2027, 0, 1);
  const answers = new Answers({
    age: 27, birth: { year: 1999, month: 5, day: 3 }, family: ['multi'], extra: new Set(['disability']),
    more: { single: new Set(['yes']), train: new Set(['kdt']) }, pick: { sex: 'na', live: 'yes', gu: '북구', job: 'none', now: 'seek' },
  });
  writeDraft({ answers, step: 'detail', now }, storage);
  assert.doesNotMatch([...storage.data.values()].join(), /1999|birth|multi|disability|single|kdt/);
  const draft = readDraft(storage);
  assert.deepEqual([draft.unsaved, draft.step, draft.answers.noFamily], [true, 'family', false]); // 다문화만 골랐으면 가족을 다시 묻는다
});

test('임시 저장이 없거나 읽을 수 없으면 처음부터 시작한다', () => {
  for (const text of [null, '{', '{}', '{"answers":{},"step":"gu","at":0}', '{"answers":{"age":27},"step":"home","at":0}', '{"answers":{"age":27},"step":"gu"}']) {
    assert.equal(readDraft({ getItem: () => text }), null, String(text));
  }
});
