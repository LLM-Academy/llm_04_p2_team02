// 시연용 주소: 주소 뒤에 ?demo를 붙이면 발표와 영상에 쓰는 화면으로 시작한다. (app/lib/ui/setup/demo_page.dart를 옮김)
// 언제 열어도 날짜가 같고, 예시 인물을 고르거나 처음부터 직접 고른다. 평소에 쓰던 내용은 건드리지 않는다.
import { EXAMPLES } from './rules/answers.js';
import { h } from './ui/dom.js';
import { pickFrame } from './ui/parts.js';

export const isDemo = (search) => new URLSearchParams(search).has('demo');
export const demoDay = () => new Date(2026, 11, 30); // 2026년 12월 30일

// choose(만드는 일): 고른 예시 인물로 시작한다. 넘기지 않으면 처음부터 직접 고른다.
export function demoScreen(choose) {
  const day = demoDay();
  return pickFrame({
    back: '',
    title: '시연용\n예시 인물',
    subtitle: '모두 가상 인물이에요. 여기서 고른 내용은 이 창을 닫으면 지워져요.',
    bottom: h('button', { type: 'button', class: 'big', onclick: () => choose() }, '처음부터 직접 고르기'),
  },
  h('p', { class: 'summary' }, `${day.getFullYear()}년 ${day.getMonth() + 1}월 ${day.getDate()}일로 고정한 화면이에요.`),
  h('div', { class: 'cards people' }, EXAMPLES.map(({ name, make }, i) =>
    h('button', { type: 'button', class: 'card', 'data-key': `person ${i}`, onclick: () => choose(make) }, name))));
}
