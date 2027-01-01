// 함께 받을 수 없는 지원 둘을 나란히 놓고 받는 것, 조건, 신청 시기를 견주는 화면. 어느 쪽이 낫다고 정해 주지 않는다.
// 어느 것끼리 겹치는지는 자료(conflict)에 적힌 것만 쓴다. (app/lib/ui/detail/compare_page.dart를 옮김)
import { comparePair } from './rules/plan.js';
import { LOAN, VERDICT } from './rules/support.js';
import { josa } from './rules/util.js';
import { plainDates, words } from './rules/words.js';
import { h, icon } from './ui/dom.js';
import { frame, glyph, listOf, rowButton } from './ui/parts.js';

const ASK_SHOWN = 3; // 확인할 것을 처음에 보여주는 수

// 비교 화면으로 가는 줄들. pairs는 [지원, 지원]의 목록, other는 한 지원의 화면이라 상대의 이름만 적으면 되는지.
export const compareRows = (pairs, go, { other = false } = {}) => pairs.length > 0 && h('div', { class: 'box line compare-rows' }, listOf(pairs.map(([a, b]) => {
  let text = `${josa(a.short, '과', '와')} ${b.short} 비교하기`;
  if (pairs.length === 1) text = '둘을 나란히 비교하기';
  else if (other) text = `${josa(b.short, '과', '와')} 비교하기`;
  return rowButton({ key: `compare ${a.id} ${b.id}`, onPress: () => go({ step: 'compare', id: `${a.id} ${b.id}` }) }, h('span', { class: 'row-text' }, h('b', {}, words(text))), icon('next'));
})));

const label = (text, look = '') => h('p', { class: `versus-label ${look}` }, words(text));
const line = (text, look) => h('p', { class: look }, words(text));

// 맨 위의 이름 카드. 누르면 그 지원의 자세한 화면이 나온다.
function nameCard(x, go) {
  const state = !x.open ? x.closedText : x.hard ? '어려워 보여요' : VERDICT[x.verdict].long;
  const look = !x.open ? '' : x.verdict === 'ok' && !x.hard ? 'ok' : 'check';
  return h('button', { type: 'button', class: 'box versus-name', 'data-key': `name ${x.id}`, 'data-field': x.field, onclick: () => go({ step: 'item', id: x.id }) },
    h('span', { class: 'versus-top' }, glyph(x.icon), icon('next')),
    h('b', {}, words(x.name), x.who && h('em', {}, ` ${x.who}`)),
    h('span', { class: `mark-text ${look}` }, state));
}

const gets = (x) => [
  x.amount && x.amount !== x.get && line(x.amount, 'versus-big'),
  line(x.get),
  x.aside && label(LOAN[x.loan].long, 'check'),
];

const conditions = (x, all) => [
  x.hard && [label('어려워 보여요', 'check'), line(x.hard)],
  x.yes.length > 0 && [label('맞는 조건', 'ok'), x.yes.map((t) => line(t))],
  x.ask.length > 0 && [
    label(`확인할 것 ${x.ask.length}가지`, 'check'),
    (all ? x.ask : x.ask.slice(0, ASK_SHOWN)).map((t) => line(t)),
    !all && x.ask.length > ASK_SHOWN && label(`그 밖에 ${x.ask.length - ASK_SHOWN}가지`),
  ],
];

const times = (x, today) => [
  line(x.open ? '지금 접수하고 있어요' : x.closedText, 'semi'),
  line(plainDates(x.when)),
  x.endsSoon(today) && line(x.endsText(today), 'bold'),
];

export function compareScreen({ r, id, go }) {
  const pair = comparePair(r, ...id.split(' '));
  if (!pair) {
    return frame({ field: 'closed', title: '지금은 비교할 수 없어요' }, h('p', {}, '조건이나 날짜, 지원 내용이 바뀌어서 둘 중 하나가 내 목록에서 빠졌어요.'));
  }
  const open = pair.filter((x) => x.open), quoted = pair.filter((x) => /중복|함께/.test(x.quote));
  let subtitle = '지금은 둘 다 접수하고 있지 않아요. 다음에 열릴 때 하나를 고르세요.';
  if (open.length === 2) subtitle = '둘 중 하나를 골라야 해요. 나란히 보고 정해 보세요.';
  else if (open.length === 1) subtitle = `지금은 ${open[0].short}만 접수하고 있어요.`;

  const beside = (cell) => h('div', { class: 'versus' }, pair.map((x) => h('div', { class: 'box' }, label(x.short), cell(x))));
  const part = (title, ...children) => h('section', {}, h('h2', { class: 'step-title' }, title), children);

  // 확인할 것이 많으면 세 가지만 보이고, 누르면 모두 나온다.
  const asks = h('section'), showAsks = (all) => asks.replaceChildren(h('h2', { class: 'step-title' }, '조건'), beside((x) => conditions(x, all)),
    ...(pair.some((x) => x.ask.length > ASK_SHOWN)
      ? [h('button', { type: 'button', class: 'plain', 'aria-expanded': String(all), onclick: () => { showAsks(!all); asks.querySelector('.plain').focus({ preventScroll: true }); } }, all ? '확인할 것 줄여서 보기' : '확인할 것 모두 보기')]
      : []));
  showAsks(false);

  return frame({ field: 'plan', title: '같이 못 받는\n지원이에요', subtitle: words(subtitle) },
    h('div', { class: 'versus' }, pair.map((x) => nameCard(x, go))),
    part('받는 것', beside(gets)),
    asks,
    part('신청 시기', beside((x) => times(x, r.today))),
    quoted.length > 0 && part('공고에 적힌 문장', quoted.map((x) => h('blockquote', {}, label(x.name), line(x.quote)))),
    h('p', { class: 'note' }, '팀이 공고를 보고 정리한 표에 함께 받을 수 없다고 적힌 것만 알려드려요. 신청하기 전에 담당 기관에 다시 확인하세요. 최종 자격은 담당 기관이 정합니다.'));
}
