// 시연용 주소: 영상 대본(video/script.md)에 적힌 건수가 그대로 나오는지.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoDay, isDemo } from '../public/demo.js';
import { Answers, EXAMPLES, chatLink } from '../public/rules/answers.js';
import { Result } from '../public/rules/result.js';
import { catalog } from './helpers.js';

const result = (a) => new Result(a, catalog, demoDay());

test('주소 뒤에 ?demo가 있을 때만 시연용이다', () => {
  for (const search of ['?demo', '?demo=1', '?a=1&demo']) assert.ok(isDemo(search), search);
  for (const search of ['', '?', '?demonstration', '?x=demo']) assert.ok(!isDemo(search), search);
});

test('대본에 적힌 건수: 지수 6건, 유진 15건, 현우 37건', () => {
  assert.deepEqual(EXAMPLES.map(({ make }) => result(make()).now.length), [6, 15, 37]);
});

test('대본 3번처럼 직접 고른 지수도 6건이고, 주거가 가장 먼저 나온다', () => {
  const a = new Answers({ age: 27, noFamily: true });
  for (const [key, value] of Object.entries({ sex: 'f', live: 'no', when: 'm1', gu: '북구', job: 'work', workSame: 'yes' })) a.choose(key, value);
  const r = result(a);
  assert.deepEqual([r.now.length, r.rank[0].field], [6, 'home']);
});

test('대본 6번의 전월세 상담소가 열려 있고, 확인할 것과 공고 문장이 있다', () => {
  const x = result(EXAMPLES[0].make()).find('a3');
  assert.ok(x.open && x.ask.length > 0 && x.quote && !x.quoteRepeats);
});

test('시연 중에 채팅으로 가면 시연용이라는 표시도 넘긴다', () => {
  const a = EXAMPLES[0].make();
  assert.equal(chatLink(a, true).replace('?demo', ''), chatLink(a));
  assert.ok(isDemo(new URL(chatLink(a, true), 'http://x').search));
  assert.ok(!isDemo(new URL(chatLink(a), 'http://x').search));
});
