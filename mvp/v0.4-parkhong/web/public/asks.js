// 지원 상세의 "확인할 것". 내가 답할 수 있는 것은 그 자리에서 답하고, 기관이나 회사에 물어볼 것은 따로 모은다.
import { splitAsks } from './rules/asks.js';
import { sayOptions } from './rules/said.js';
import { words } from './rules/words.js';
import { ageStepper, checks, choices } from './ui/controls.js';
import { h } from './ui/dom.js';
import { marks, section } from './ui/parts.js';

const columnsOf = (options) => (options.some(([, text]) => text.length > 12) ? 1 : options.length < 4 ? options.length : 2);
const SAID = { not: '안 맞을 수 있어요', unsure: '잘 모르겠어요' };

// 설정의 질문 하나. 하나만 고르는 것은 누르면 바로 반영하고, 여러 개를 고르거나 나이를 적는 것은 다 적은 뒤에 반영한다.
function settingField(q, a, answer) {
  const { key, kind, many, options, columns = options && columnsOf(options) } = q, name = `ask-${key}`;
  if (kind !== 'age' && !many) {
    return choices({ name, options, columns, value: a.pick[key], onPick: (value) => answer((b) => (kind === 'pick' ? b.choose(key, value) : b.toggleMore(key, value))) });
  }
  let age = null;
  const draft = a.copy(), box = h('div'), done = h('button', { type: 'button', class: 'second', disabled: true, onclick: () => answer((b) => {
    if (kind === 'age') b.parentAge = age;
    else b.more = { ...b.more, [key]: draft.more[key] };
  }) }, '이렇게 답하기');
  const draw = () => {
    if (kind === 'age') box.replaceChildren(h('div', { class: 'small-age' }, ageStepper({ value: null, min: 40, max: 99, initial: 70, label: q.title, onChange: (n) => { age = n; done.disabled = n === null; } })));
    else {
      box.replaceChildren(checks({ name, options, picked: draft.more[key] ?? new Set(), onPick: (value) => {
        draft.toggleMore(key, value, true);
        draw();
        box.querySelector(`[value="${value}"]`).focus({ preventScroll: true });
      } }));
      done.disabled = !draft.more[key]?.size;
    }
  };
  draw();
  return h('div', {}, box, done);
}

const block = (texts, ...field) => h('div', { class: 'ask-one', role: 'group', 'aria-label': texts[0] }, marks(texts, false), field);

// contact: 문의 글로 가는 줄. answer(edit): 답을 바꾸고 다시 그리는 함수
export function askSections({ r, x, keep, answer, contact }) {
  if (!x.ask.length && !x.said.length) return contact && h('div', { class: 'box line' }, contact);
  const { settings, direct, others, know } = splitAsks(r, x, keep), count = settings.length + direct.length;
  const refused = x.said.some(({ value }) => value === 'not');
  return [
    count > 0 && section('내가 답하면 사라지는 것',
      h('p', { class: 'note-in' }, '아는 것만 눌러 주세요. 안 눌러도 괜찮아요.'),
      settings.map(({ q, texts }) => block(texts, h('p', { class: 'ask-title' }, q.title, q.hint && h('small', {}, q.hint)), settingField(q, r.answers, answer))),
      direct.map(({ text, options }, i) => block([text], choices({ name: `say-${i}`, options, columns: columnsOf(options), onPick: (value) => answer((b) => b.say(text, value)) }))),
      direct.length > 0 && h('p', { class: 'note-in' }, '네, 아니요처럼 바로 누른 답은 저장하지 않아요. 앱을 새로 열면 지워져요.')),
    x.said.length > 0 && section('내가 답한 것', h('ul', { class: 'said' }, x.said.map(({ text, value }) => h('li', {},
      h('span', { class: 'row-text' }, h('small', {}, words(text)), h('b', {}, sayOptions(text).find(([key]) => key === value)[1])),
      h('button', { type: 'button', class: 'open', 'aria-label': `다시 답하기: ${text}`, onclick: () => answer((b) => b.say(text, null), '다시 답해 주세요.') }, '다시 답하기'))))),
    others.length > 0 && section('기관이나 회사에 물어볼 것',
      refused && h('p', { class: 'tip strong' }, '안 맞는다고 답한 조건이 있어요. 예외가 있는지 기관에 확인해 보세요.'),
      h('ul', { class: 'marks' }, others.map((text) => {
        const value = x.said.find((s) => s.text === text)?.value;
        return h('li', {}, words(text), value && h('small', { class: 'ask-said' }, ` (내 답: ${SAID[value]})`));
      })), contact),
    know.length > 0 && section('공고와 견주어 볼 것', marks(know, false)),
    !others.length && contact && h('div', { class: 'box line' }, contact),
  ];
}
