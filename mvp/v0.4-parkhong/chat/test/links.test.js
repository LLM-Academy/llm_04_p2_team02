// 찾아 주는 지원의 링크가 사이트 첫 화면으로 가지 않는지
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { search } from '../src/search.js';

const policies = JSON.parse(readFileSync(new URL('../data/policies.json', import.meta.url), 'utf8'));
// 공고가 "고용24 첫 화면에서 검색하라"고 안내하는 것. 더 알맞은 공식 페이지를 찾으면 지운다.
const HOME_ONLY = ['P009'];

test('접수 중인 지원의 링크는 사이트 첫 화면이 아니다', () => {
  const { items, more } = search(policies, {}, '2027-01-01');
  const home = [...items, ...more].filter(({ policy }) => {
    const { pathname } = new URL(policy.url);
    return pathname === '/' || /\/main\.do$|\/man001\.do$/.test(pathname);
  }).map(({ policy }) => policy.id);
  assert.deepEqual(home, HOME_ONLY);
});
