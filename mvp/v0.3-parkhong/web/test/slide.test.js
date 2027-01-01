// 메인화면과 리스트 넘기기: 어느 쪽으로 끌면 무엇이 나오고, 얼마나 끌어야 넘어가는지
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sideOf, turnsOver } from '../public/ui/slide.js';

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
