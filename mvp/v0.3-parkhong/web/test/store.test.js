// 고른 답을 이 기기에 두는 것.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Answers, EXAMPLES } from '../public/rules/answers.js';
import { Plan } from '../public/rules/plan.js';
import { clear, read, write } from '../public/store.js';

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
