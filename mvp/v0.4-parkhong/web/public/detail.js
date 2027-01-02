// 선택 사항 화면. 묶음을 눌러 펼친 것만 답하면 되고, 아무것도 안 골라도 넘어갈 수 있다.
import { answerText, detailGroups, shortName, tally } from './rules/detail.js';
import { premiumField } from './premium.js';
import { ageStepper, checks, choices, question } from './ui/controls.js';
import { h, icon } from './ui/dom.js';

// 글이 길면 한 줄에 하나씩
const columnsOf = (options) => (options.length < 2 || options.some(([, text]) => text.length > 12) ? 1 : 2);

function field(q, { a, now, change, touch, opened }) {
  const { key, kind, many, options, columns = options && columnsOf(options) } = q;
  if (kind === 'age') {
    return h('div', { class: 'small-age' }, ageStepper({ value: a.parentAge, min: 40, max: 99, initial: 70, label: q.title, onChange: (age) => touch(() => { a.parentAge = age; }) }));
  }
  if (kind === 'premium') return premiumField({ a, now, change, touch, opened, used: q.used });
  if (kind === 'extra') return checks({ name: key, options, picked: a.extra, onPick: (value) => change(() => a.toggleExtra(value)) });
  if (many) return checks({ name: key, options, picked: a.more[key] ?? new Set(), onPick: (value) => change(() => a.toggleMore(key, value, true)) });
  const value = kind === 'more' ? [...(a.more[key] ?? [])][0] : a.pick[key];
  // 다시 누르면 풀린다.
  const onPick = (next) => change(() => {
    if (kind === 'more') a.toggleMore(key, next);
    else if (next === value) a.clear(key);
    else a.choose(key, next);
  });
  return choices({ name: key, options, columns, value, onPick });
}

// opened: 펼친 묶음의 이름들, result: 지금 답으로 본 결과를 만드는 함수
export function detailContent({ a, result, catalog, now, change, touch, opened, redraw, mail }) {
  const box = h('section', { class: 'box tally', role: 'status' });
  const count = () => {
    const { total, ok, asks, hard } = tally(result());
    box.replaceChildren(h('b', {}, `살펴볼 지원 ${total}건`), h('p', {}, `맞아 보여요 ${ok} · 확인할 것 ${asks}가지${hard ? ` · 어려워 보여요 ${hard}` : ''}`));
  };
  count();
  // 부모님 나이는 적는 동안 화면을 다시 그리지 않으므로 건수만 고친다.
  const typed = (edit) => {
    touch(edit);
    count();
  };
  const groups = detailGroups(a, catalog, now).map((g) => {
    const on = opened.has(g.id), answers = g.questions.map((q) => answerText(a, q)).filter(Boolean);
    const turn = () => {
      if (!opened.delete(g.id)) opened.add(g.id);
      redraw();
    };
    return h('div', { class: `card fold${g.done ? ' on' : ''}` },
      h('button', { type: 'button', class: 'card-head', 'data-key': `group ${g.id}`, 'aria-expanded': String(on), onclick: turn },
        h('span', { class: `glyph ${g.tint}` }, icon(g.icon)),
        h('span', { class: 'card-text' }, h('b', {}, g.name), h('small', {}, answers.join(' · ') || g.questions.map((q) => shortName(q.key)).join(' · '))),
        h('span', { class: `turn${on ? ' up' : ''}` }, icon('down'))),
      on && h('div', { class: 'card-more' }, g.questions.map((q) => question(q.key, q.title, field(q, { a, now, change, touch: typed, opened }), q.hint))));
  });
  return [
    box,
    h('div', { class: 'cards' }, groups),
    mail,
    h('p', { class: 'note' }, '답하면 결과가 달라지는 것과 소득을 어림하는 것만 물어요. 모르는 것은 안 골라도 돼요. 교육과 수당, 건강보험료, 보증금, 한부모인지, 혼인신고 시기, 해당하는 상황처럼 민감할 수 있는 답은 저장하지 않아서, 채팅에 다녀오거나 앱을 새로 열면 다시 골라야 해요.'),
  ];
}
