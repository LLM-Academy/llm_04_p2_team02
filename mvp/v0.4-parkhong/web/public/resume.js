// 고르다 만 답이 있을 때 앱을 다시 열면 나오는 화면. 이어서 할지 처음부터 할지 고른다.
import { FLOW, STEPS } from './rules/steps.js';
import { h, icon } from './ui/dom.js';
import { listOf, pickFrame, section } from './ui/parts.js';

export function resumeScreen({ draft: { answers, step, unsaved, at }, onward, restart }) {
  const done = FLOW.slice(1, FLOW.indexOf(step)).filter((name) => STEPS[name].value && name !== 'detail' && !STEPS[name].missing(answers).length);
  return pickFrame({
    back: '',
    title: '고르던 것을\n이어서 할까요?',
    subtitle: `${at.getMonth() + 1}월 ${at.getDate()}일에 "${STEPS[step].label}"까지 왔어요. 여기부터 이어서 물어볼게요.`,
    bottom: [
      h('button', { type: 'button', class: 'big', onclick: onward }, '이어서 하기'),
      h('button', { type: 'button', class: 'plain', onclick: restart }, '처음부터 하기')],
  },
  done.length > 0 && section('지금까지 고른 것', listOf(done.map((name) => h('span', { class: 'row' },
    h('span', { class: 'row-name' }, STEPS[name].label), h('span', { class: 'row-text' }, STEPS[name].value(answers)), icon('check'))))),
  unsaved && h('p', { class: 'tip strong' }, UNSAVED),
  h('p', { class: 'note' }, '고르던 내용은 이 기기에만 저장해요. 처음부터 하면 지워져요.'));
}

export const UNSAVED = '생년월일, 교육, 건강보험료처럼 민감할 수 있는 답은 저장하지 않아서 다시 골라야 해요.';
