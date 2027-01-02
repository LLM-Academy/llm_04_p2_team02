// 메인화면과 리스트 넘기기: 어느 쪽으로 끌면 무엇이 나오고, 얼마나 끌어야 넘어가는지
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePush, sideOf, turnsOver } from '../public/ui/slide.js';

test('메인화면에서는 왼쪽으로, 리스트에서는 오른쪽으로 끌 때만 넘어간다', () => {
  assert.deepEqual([sideOf('home', -20), sideOf('home', 20), sideOf('list', 20), sideOf('list', -20)], ['list', null, 'home', null]);
  for (const step of ['item', 'plan', 'review', 'mine', 'gu']) assert.equal(sideOf(step, -20) ?? sideOf(step, 20), null, step);
});

test('4분의 1을 넘게 끌거나 빠르게 튕기면 넘어가고, 조금 끌면 돌아온다', () => {
  assert.equal(turnsOver(120, 390, 0), true);
  assert.equal(turnsOver(60, 390, 0), false);
  assert.equal(turnsOver(60, 390, 0.8), true); // 짧게 튕김
  assert.equal(turnsOver(5, 390, 2), false); // 누르다가 손이 흔들림
  assert.equal(turnsOver(200, 390, -0.8), false); // 끌다가 마음을 바꿔 되돌림
});

test('터치패드는 옆으로 충분히 밀었을 때 한 번만 넘기고, 멈췄다가 밀면 다시 넘긴다', () => {
  const push = makePush(), run = (x, y, from) => Array.from({ length: 8 }, (_, i) => push({ x, y, at: from + i * 16 })).filter((dx) => dx !== 0);
  assert.deepEqual(run(40, 0, 0).map((dx) => sideOf('home', dx)), ['list']);
  assert.deepEqual(run(-40, 0, 1000).map((dx) => sideOf('list', dx)), ['home']);
  assert.deepEqual(run(5, 0, 2000), []); // 살짝 스침
  assert.deepEqual(run(20, 40, 3000), []); // 위아래로 내려 보는 중
});
