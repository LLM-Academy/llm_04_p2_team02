// 지원 고르기, 내 계획, 담은 지원 하나의 화면. (app/lib/ui/review/pick_page.dart, detail/plan_page.dart, plan_item_page.dart를 옮김)
// act는 내 계획을 고치는 일들: move(지원, 단계, 알림), drop(번호, 알림), edit(번호, 고칠 값)
import { compareRows } from './compare.js';
import { linkOf } from './rules/links.js';
import { loanTitle } from './rules/list.js';
import { STAGE, changesOf, choicesOf, conflictText, conflictsIn, dateHint, nextText, nextUp, planLine, questionOf, questionText } from './rules/plan.js';
import { LOAN, VERDICT } from './rules/support.js';
import { addDays, isoDate, monthDay, parseDay } from './rules/util.js';
import { words } from './rules/words.js';
import { h, icon } from './ui/dom.js';
import { FIELDS } from './ui/fields.js';
import { frame, glyph, listOf, marks, phoneSection, pickFrame, rowButton, section, small } from './ui/parts.js';

const KEEP = 3; // 지원 고르기에서 분야마다 먼저 보이는 수. 하나만 남을 때는 그냥 다 보인다.
const REMINDER = '준비할 서류와 최종 자격은 공식 안내와 담당 기관에서 확인하세요.';

const bigButton = (text, onPress) => h('button', { type: 'button', class: 'big', 'data-key': 'next', onclick: onPress }, text);
const warning = (pairs, go) => pairs.length > 0 && h('section', { class: 'box warn' }, h('h2', {}, '함께 받을 수 없어요'), pairs.map(([a, b]) => h('p', {}, words(conflictText(a, b)))), compareRows(pairs, go));

// ── 목록 맨 위의 노란 줄: 담은 것이 없으면 지원 고르기, 있으면 내 계획 ──

export function planBar({ r, plan, go }) {
  const { active, asking } = plan.groups(r), any = plan.ids.length > 0;
  let next = '마음에 드는 지원을 내 계획에 담아요';
  if (asking.length) next = `오늘 확인할 것 ${asking.length}건`;
  else if (active.length) {
    const [x, p] = nextUp(active);
    next = `${x.short} ${nextText(x, p, r.today)}`;
  } else if (any) next = '진행 중인 지원이 없어요';
  return h('div', { class: 'box plan-bar' }, rowButton({ key: 'plan', field: 'plan', onPress: () => go({ step: any ? 'plan' : 'pick' }) },
    glyph('clip'), h('span', { class: 'row-text' }, h('b', {}, any ? '내 계획' : '지원 고르기'), small(next)),
    active.length > 0 && h('b', {}, `${active.length}건`), icon('next')));
}

// ── 지원 고르기: 누르면 바로 담긴다 ──

// first는 먼저 볼 지원. 맨 앞에 따로 보여준다. onward는 추천 결과에서 이어서 온 것인지로, 다 고르면 메인화면으로 간다.
export function pickScreen({ r, plan, first, fixing, onward, go, act, opened, openMore }) {
  const picked = plan.groups(r).active.map(([x]) => x), clash = conflictsIn(picked)[0];
  const card = (x) => {
    const p = plan.of(x.id), on = plan.isActive(x.id), started = p !== null && p.stage !== 'picked';
    const state = started ? STAGE[p.stage] : x.aside ? LOAN[x.loan].long : VERDICT[x.verdict].long;
    return h('div', { class: `card pick${on ? ' on' : ''}`, 'data-field': x.field },
      h('label', { class: 'card-head' },
        h('input', { type: 'checkbox', checked: on, 'data-key': `pick ${x.id}`, onclick: () => (on ? act.unpick(x) : act.move(x, 'picked')) }),
        h('span', { class: 'mark' }, icon('check')), glyph(x.icon),
        h('span', { class: 'card-text' },
          h('b', {}, words(x.name), x.who && h('em', {}, ` ${x.who}`)),
          h('small', { class: 'one-line' }, words(x.amount || x.get)),
          h('span', { class: `mark-text ${!x.aside && x.verdict === 'ok' ? 'ok' : 'check'}` }, state))),
      h('button', { type: 'button', class: 'see', 'data-key': `see ${x.id}`, 'aria-label': `${x.name} 자세히 보기`, onclick: () => go({ step: 'item', id: x.id }) }, '자세히'));
  };
  const group = (title, items, key) => {
    const cut = key && items.length > KEEP + 1 && !opened.has(key), hidden = items.length - KEEP;
    return items.length > 0 && h('section', { class: 'pick-group' },
      h('h2', {}, title, h('small', {}, `${items.length}건`)),
      h('div', { class: 'cards' }, (cut ? items.slice(0, KEEP) : items).map(card)),
      cut && h('button', { type: 'button', class: 'more', onclick: () => openMore(key, `pick ${items[KEEP].id}`) }, `${hidden}건 더 보기`, icon('down')));
  };
  const n = picked.length;
  return pickFrame({
    title: '마음에 드는\n지원을 담아 주세요',
    subtitle: `담은 지원으로 내 계획을 만들어요.${fixing ? '' : ' 안 담고 넘어가도 돼요.'}`,
    bottom: [
      h('p', { class: 'clash', role: 'status' }, clash && words(conflictText(...clash))),
      clash && h('button', { type: 'button', class: 'link clash-link', 'data-key': 'compare', onclick: () => go({ step: 'compare', id: clash.map((x) => x.id).join(' ') }) }, '둘을 나란히 비교하기'),
      bigButton(fixing ? `다 골랐어요 (${n}건)` : n ? `${n}건으로 내 화면 만들기` : '메인화면 보기', () => (onward ? go({ step: 'home' }) : history.back())),
    ],
  },
  group('먼저 볼 지원', first),
  r.rank.filter(({ field }) => field !== 'culture').map(({ field }) => group(FIELDS[field].name, r.inField(field).filter((x) => !x.unclear && !first.includes(x)), `pick ${field}`)),
  ((loans) => group(loanTitle(loans), loans, 'pick loan'))(r.supports.filter((x) => x.open && x.aside)));
}

// ── 내 계획: 담은 지원의 목록 ──

export function planScreen({ r, plan, go }) {
  const { active, asking, rest, later, received, hidden } = plan.groups(r);
  const row = ([x, p]) => {
    const kind = questionOf(x, p, r.today);
    return rowButton({ key: x.id, field: x.field, onPress: () => go({ step: 'planItem', id: x.id }) },
      glyph(x.icon),
      h('span', { class: 'row-text' },
        h('b', {}, words(x.name), x.who && h('em', {}, ` ${x.who}`)),
        kind ? h('span', { class: 'mark-text check' }, words(questionText(kind, x, p, r.today))) : small(planLine(x, p, r.today)),
        changesOf(x, p, r.catalog, r.today).length > 0 && h('span', { class: 'mark-text ok' }, '담은 뒤에 내용이 바뀌었어요')),
      icon('next'));
  };
  const box = (title, items) => items.length > 0 && section(title, listOf(items.map(row)));
  const pick = () => go({ step: 'pick', fixing: true });
  return frame({
    field: 'plan', title: '내 계획', otter: true,
    subtitle: active.length ? `진행 중인 지원 ${active.length}건${asking.length ? ` · 오늘 확인할 것 ${asking.length}건` : ''}` : '진행 중인 지원이 없어요',
    bottom: active.length === 0 && bigButton('지원 담기', pick),
  },
  warning(conflictsIn(active.map(([x]) => x)), go),
  box('오늘 확인할 것', asking),
  box('진행 중', rest),
  hidden.length > 0 && section(`지금 목록에 없는 지원 ${hidden.length}건`, listOf(hidden.map(({ id, name, p }) =>
    rowButton({ key: id, onPress: () => go({ step: 'planItem', id }) }, h('span', { class: 'row-text' }, h('b', {}, words(name))), h('span', { class: 'mark-text' }, STAGE[p.stage]), icon('next'))))),
  box('다음에 다시 볼 지원', later),
  box(`받은 지원 ${received.length}건`, received),
  active.length > 0 && h('div', { class: 'box line' }, rowButton({ key: 'pick', onPress: pick }, h('span', { class: 'row-text' }, h('b', {}, '지원 더 고르기')), icon('next'))),
  h('p', { class: 'note' }, REMINDER));
}

// ── 담은 지원 하나: 큰 버튼은 다음 할 일 하나이고, 다른 상황은 "어디까지 했나요?"에서 고른다 ──

const MOVED = {
  picked: '아직 시작하지 않은 것으로 바꿨어요.', applying: '신청 중으로 바꿨어요.', waiting: '결과를 기다리는 것으로 바꿨어요.',
  selected: '선정된 것으로 바꿨어요.', done: '받은 지원으로 옮겼어요.', later: '다음에 다시 볼 지원으로 옮겼어요.',
};

// 신청 전 → 신청 중 → 결과 → 받음
function stageBar(stage) {
  const at = { picked: 0, applying: 1, waiting: 2, selected: 2 }[stage] ?? 3;
  return h('div', { class: 'box stages', role: 'img', 'aria-label': `지금 단계: ${STAGE[stage]}` },
    ['신청 전', '신청 중', stage === 'selected' ? '선정됨' : '결과', '받음'].map((name, i) => h('span', { class: `${i <= at ? 'on' : ''}${i === at ? ' now' : ''}` }, name)));
}

// 조건이나 날짜, 자료가 바뀌어 목록에서 빠진 지원
function goneScreen(item, id, act) {
  if (!item) return frame({ field: 'plan', title: '내 계획에 없는 지원이에요' });
  const { name, p } = item;
  return frame({
    field: 'plan', title: name, subtitle: [STAGE[p.stage], p.on && `${p.stage === 'selected' ? '서류 기한' : '결과 발표'} ${monthDay(p.on)}`].filter(Boolean).join(' · '),
    bottom: bigButton('내 계획에서 빼기', () => { act.drop(id, '내 계획에서 뺐어요.'); history.back(); }),
  }, h('p', {}, '조건이나 날짜, 지원 내용이 바뀌어서 목록에서 빠졌어요. 신청한 것은 담당 기관에 확인하세요. 조건을 되돌리면 다시 나올 수 있어요.'));
}

export function planItemScreen({ r, id, plan, go, act }) {
  const x = r.find(id), p = plan.of(id), { today } = r;
  if (!x) return goneScreen(plan.snapshot(id), id, act);
  if (!p) return frame({ field: 'plan', title: x.name }, h('p', {}, '내 계획에서 뺐어요. 다시 담으려면 지원을 찾아 "내 계획에 담기"를 눌러 주세요.'));

  const kind = questionOf(x, p, today), changes = changesOf(x, p, r.catalog, today);
  const move = (stage) => act.move(x, stage, MOVED[stage]);
  const visit = () => window.open(x.url, '_blank', 'noopener,noreferrer');
  const result = h('dialog', { 'aria-labelledby': 'result' }, h('h2', { id: 'result' }, '어떻게 됐나요?'), listOf([['selected', '선정됐어요'], ['later', '안 됐어요']].map(([stage, text]) =>
    h('button', { type: 'button', class: 'row', onclick: () => { result.close(); move(stage); } }, h('span', { class: 'row-text' }, h('b', {}, text))))));

  const next = {
    picked: kind === 'missed' ? ['신청했어요', () => move('waiting')] : ['신청 시작하기', () => { visit(); move('applying'); }],
    applying: ['신청했어요', () => move('waiting')],
    waiting: ['결과가 나왔어요', () => result.showModal()],
    selected: ['혜택을 받았어요', () => move('done')],
    later: [linkOf(x).title, visit],
  }[p.stage];

  const choose = (stage) => {
    if (stage === null) {
      act.drop(id, '내 계획에서 뺐어요.');
      history.back();
    } else if (stage !== p.stage) move(stage);
    else if (kind) act.edit(id, { seen: today }, '알겠어요. 다음에 또 물어볼게요.');
  };

  const note = (text, look) => h('p', { class: `box say ${look}` }, words(text));
  const dated = p.stage === 'waiting' || p.stage === 'selected', dateName = p.stage === 'waiting' ? '결과가 나오는 날' : '서류 기한';
  const first = isoDate(today), last = isoDate(addDays(today, 365));
  const setDate = ({ target: { value } }) => {
    // 년도를 적는 동안에도 부르므로, 범위에 들어온 날만 넣는다. 지우면 빈 글이 온다.
    if (value === '' || (value >= first && value <= last)) act.edit(id, { on: value ? parseDay(value) : null });
  };

  return frame({ field: 'plan', title: x.name, subtitle: words(planLine(x, p, today)), bottom: next && bigButton(...next) },
    p.stage !== 'later' && stageBar(p.stage),
    kind && note(questionText(kind, x, p, today), 'warn'),
    x.hard && note(`답한 내용으로는 어려워 보여요. ${x.hard}`, 'dim'),
    changes.length > 0 && note(`담은 뒤에 바뀌었어요: ${changes.join(', ')}. 다시 확인해 주세요.`, 'news'),
    p.stage === 'selected' && !kind && note('약정이나 서류를 낼 기한이 있는지 꼭 확인하세요. 놓치면 포기한 것으로 볼 수 있어요.', 'warn'),
    p.stage === 'picked' && x.ask.length > 0 && section('신청하기 전에 확인하세요', marks(x.ask, false),
      h('label', { class: 'todo asked' },
        h('input', { type: 'checkbox', checked: p.asked, 'data-key': 'asked', onclick: () => act.edit(id, { asked: !p.asked }) }),
        h('span', { class: 'mark' }, icon('check')), h('span', {}, '확인했어요'))),
    p.stage === 'picked' && x.ask.length > 0 && !p.asked && phoneSection(x),
    h('div', { class: 'box line' }, listOf([
      ...(dated ? [h('label', { class: 'row' }, h('span', { class: 'row-text' }, h('b', {}, dateName)),
        h('input', { type: 'date', min: first, max: last, value: p.on ? isoDate(p.on) : '', 'data-key': 'date', onchange: setDate }))] : []),
      rowButton({ key: 'item', onPress: () => go({ step: 'item', id }) }, h('span', { class: 'row-text' }, h('b', {}, '지원 내용과 공식 안내')), icon('next')),
    ])),
    dated && !p.on && h('p', { class: 'note' }, dateHint(x, p, today)),
    section('어디까지 했나요?', h('p', { class: 'summary' }, kind ? '그대로면 지금 단계를 다시 눌러 주세요. 다음에 또 물어볼게요.' : '변경 사항이 있으면 골라 주세요.'),
      listOf(choicesOf(x, p).map(([stage, text]) => h('button', {
        type: 'button', class: `row choose${stage === p.stage ? ' on' : ''}`, 'data-key': `to ${stage ?? 'stop'}`, 'aria-pressed': String(stage === p.stage), onclick: () => choose(stage),
      }, h('span', { class: 'row-text' }, h('b', {}, text)), h('span', { class: 'mark round' }, icon('check')))))),
    h('p', { class: 'note' }, REMINDER), result);
}
