// 추천 순서, 지원 목록, 지원 상세, 내 조건 화면. 판정과 순서는 모두 Result(r)에 있는 값을 보여주기만 한다.
// (app/lib/ui/setup/priority_step.dart, summary_page.dart, home/list_view.dart, detail의 화면들을 옮김)
import { STAGE_NAMES, chatLink, kinObject, tagsOf } from './rules/answers.js';
import { closedOrder, conflictsOf, emptyFields, endingOrder, loanTitle, sectionsOf } from './rules/list.js';
import { STAGE } from './rules/plan.js';
import { FLOW, STEPS, firstMissing } from './rules/steps.js';
import { linkOf } from './rules/links.js';
import { placesOf } from './rules/places.js';
import { LOAN, VERDICT } from './rules/support.js';
import { monthDay } from './rules/util.js';
import { openedText, whenText, words } from './rules/words.js';
import { askSections } from './asks.js';
import { compareRows } from './compare.js';
import { coursesRow, hasCourses } from './courses.js';
import { planBar } from './plan.js';
import { h, icon } from './ui/dom.js';
import { FIELDS } from './ui/fields.js';
import { placeBox } from './ui/map.js';
import { turnDots } from './ui/slide.js';
import { frame, glyph, heading, listOf, logo, marks, phoneSection, rowButton, section, small } from './ui/parts.js';

const LAST_WORD = '최종 자격은 담당 기관이 정합니다.';

// ── 추천 순서 ──

// 순서는 점수로 계산한 것이라 AI가 추천했다고 적지 않는다.
export function priorityContent({ a, r, change }) {
  const place = new Map(r.rank.map((x, i) => [x.field, i + 1]));
  const preview = h('section', { class: 'box preview' },
    h('div', { class: 'preview-row', 'aria-hidden': 'true' }, r.rank.map(({ field }) => h('span', { class: 'glyph', 'data-field': field }, icon(FIELDS[field].icon)))),
    h('p', { role: 'status' }, h('b', {}, FIELDS[r.rank[0].field].name), ' 분야가 가장 먼저 보여요'),
    a.priority.length > 0 && h('button', { type: 'button', class: 'link', onclick: () => change(() => { a.priority = []; }) }, '추천대로 되돌리기'));
  const cards = r.recommended.map(({ field, why, picked }) => h('label', { class: `card rank${picked ? ' on' : ''}`, 'data-field': field },
    h('input', { type: 'checkbox', name: 'priority', value: field, checked: picked, onclick: () => change(() => a.togglePriority(field, !picked)) }),
    h('span', { class: 'place' }, place.get(field), h('span', { class: 'hidden' }, '번째')),
    glyph(FIELDS[field].icon),
    h('span', { class: 'card-text' }, h('b', {}, FIELDS[field].name), small(why)),
    icon('star')));
  return [preview, h('div', { class: 'cards', role: 'group', 'aria-labelledby': 'title' }, cards)];
}

const priorityText = (r) => {
  const picked = r.rank.filter((x) => x.picked).map((x) => FIELDS[x.field].name);
  return picked.length ? `${picked.join(', ')} 먼저` : '추천 그대로';
};

// ── 지원 목록 ──

function supportRow(x, { go, plan, showWho }) {
  const p = plan.of(x.id), stage = p && p.stage !== 'done' && p.stage !== 'later' && (p.stage === 'picked' ? '담음' : STAGE[p.stage]);
  const tail = [showWho && x.who, stage].filter(Boolean).join(' · ');
  // 지금 신청을 받지 않으면 대출이어도 그것부터 적는다.
  const mark = p?.stage === 'done' ? '받았어요' : !x.open ? (x.soon ? '예정' : x.unclear ? '접수 확인' : '접수 끝') : x.aside ? LOAN[x.loan].short : x.mark;
  return rowButton({ key: x.id, field: x.field, onPress: () => go({ step: 'item', id: x.id }) },
    glyph(x.icon),
    h('span', { class: 'row-text' },
      h('b', {}, words(x.name), tail && h('em', {}, ` ${tail}`)),
      h('small', { class: 'two-lines' }, words(x.field === 'culture' ? x.when : x.amount || x.get))),
    mark && h('span', { class: `mark-text ${p?.stage === 'done' || (x.open && !x.aside && x.verdict === 'ok') ? 'ok' : 'check'}` }, mark));
}

// 이사 단계의 할 일. 눌러서 마친 것을 표시한다.
const todoRow = (stage, todos) => (text, i) => {
  const key = `${stage}-${i}`;
  return h('label', { class: 'todo' },
    h('input', { type: 'checkbox', checked: todos.done.has(key), onclick: (event) => todos.set(key, event.target.checked) }),
    h('span', { class: 'mark' }, icon('check')), h('span', {}, words(text)));
};

function fieldSection(s, { r, go, plan, todos, opened, openMore }) {
  const { name, icon: glyphName } = FIELDS[s.field], { stage } = r.answers, cut = s.rest && !opened.has(s.field);
  const row = (x) => supportRow(x, { go, plan, showWho: !s.who });
  const count = s.field === 'culture' ? `행사 ${s.items.length}개` : s.items.length > 0 && `${s.items.length}건`;
  return h('section', { class: 'field', 'data-field': s.field },
    h('h2', { tabindex: -1 }, glyph(glyphName), h('span', {}, name, s.who && h('small', {}, ` ${s.who}`)), count && h('span', { class: 'count' }, count)),
    s.todos.length > 0 && h('div', { class: 'todos', role: 'group', 'aria-label': `${STAGE_NAMES[stage]} 할 일` }, s.todos.map(todoRow(stage, todos))),
    listOf((cut ? s.items.slice(0, s.keep) : s.items).map(row)),
    s.field === 'job' && coursesRow(r, go),
    !cut && s.loans.length > 0 && [h('h3', {}, loanTitle(s.loans)), listOf(s.loans.map(row))],
    cut && h('button', { type: 'button', class: 'more', onclick: () => openMore(s.field, [...s.items, ...s.loans][s.keep].id) }, `${s.rest} 더 보기`, icon('down')));
}

export function listScreen(context) {
  const { a, r, go, demo, turn } = context;
  const ok = r.now.filter((x) => x.verdict === 'ok').length;
  const { ending, daysLeft } = r, first = endingOrder(r)[0];
  const sameDay = ending.every((x) => x.endsOn.getTime() === first.endsOn.getTime());
  const closed = r.closed.length + r.hard.length, empty = emptyFields(r);
  return h('div', { class: 'page list' },
    h('div', { class: 'body' },
      h('header', { class: 'me' },
        logo(),
        // 고른 조건은 "내 조건"에서 보이고, 여기서는 화면 읽기로만 들려준다.
        h('p', { class: 'hidden' }, [...tagsOf(a), STAGE_NAMES[a.stage]].filter(Boolean).join(' · ')),
        h('button', { type: 'button', class: 'pill-button', 'data-key': 'mine', onclick: () => go({ step: 'mine' }) }, '조건 바꾸기')),
      h('div', { class: 'content' },
        h('div', { class: 'list-title' }, heading(`살펴볼 지원 ${r.now.length}건`),
          h('button', { type: 'button', class: 'pill-button', 'data-key': 'home', onclick: () => turn('home') }, '타일로 보기')),
        r.now.length > 0
          ? h('p', { class: 'summary' }, `맞아 보여요 ${ok} · 확인 필요 ${r.now.length - ok}`)
          : h('p', { class: 'summary' }, '지금 조건에 맞는 지원을 찾지 못했어요. 조건을 바꿔 볼까요?'),
        planBar(context),
        ending.length > 0 && h('div', { class: 'box ending' }, rowButton({ key: 'ending', onPress: () => go({ step: 'ending' }) },
          h('span', { class: 'chip' }, monthDay(first.endsOn)),
          h('span', { class: 'row-text' }, h('b', {}, sameDay ? '끝나는 지원' : '곧 끝나는 지원')),
          h('b', {}, `${daysLeft === 0 ? '오늘' : `D-${daysLeft}`} · ${ending.length}건`), icon('next'))),
        sectionsOf(r).map((s) => fieldSection(s, context)),
        (closed > 0 || empty.length > 0) && h('section', { class: 'field', 'data-field': 'closed' },
          h('h2', {}, glyph('tiles'), h('span', {}, '다른 분야')),
          listOf([
            ...empty.map((f) => h('p', { class: 'row' }, h('span', { class: 'row-text' }, h('b', {}, FIELDS[f].name)), h('span', { class: 'mark-text' }, f === 'move' ? '준비 중' : '맞는 지원 없음'))),
            ...(closed > 0 ? [rowButton({ key: 'closed', onPress: () => go({ step: 'closed' }) }, h('span', { class: 'row-text' }, h('b', {}, FIELDS.closed.name)), h('span', { class: 'mark-text' }, `${closed}건`), icon('next'))] : []),
          ])),
        h('p', { class: 'note' }, LAST_WORD))),
    h('footer', { class: 'bottom' }, h('a', { class: 'big chat', href: chatLink(a, demo) },
      h('img', { src: '/images/otter_chat.webp', alt: '', width: 36, height: 36 }), '채팅으로 물어보기'), turnDots('list')));
}

// ── 곧 끝나는 지원과 마감된 지원 ──

// 끝나는 날이나 지난 신청 시기까지 적는 목록
function detailRow(x, r, go, { ends = false, when = false } = {}) {
  return rowButton({ key: x.id, field: x.field, onPress: () => go({ step: 'item', id: x.id }) },
    glyph(x.icon),
    h('span', { class: 'row-text' },
      h('b', {}, words(x.name), x.who && h('em', {}, ` ${x.who}`)),
      ends && h('strong', {}, x.endsText(r.today)),
      small(x.amount || x.get),
      when && x.when && h('strong', {}, words(x.when)),
      x.open
        ? h('span', { class: `mark-text ${x.verdict === 'ok' ? 'ok' : 'check'}` }, VERDICT[x.verdict].long)
        : h('span', { class: 'mark-text' }, x.closedText)),
    icon('next'));
}

export function endingScreen({ r, go }) {
  return frame({ field: 'shop', title: r.ending.length ? r.endingTitle : '곧 끝나는 지원이 없어요', subtitle: r.ending.length > 0 && `${r.ending.length}건이에요. 끝난 뒤에 또 하는지는 확인이 필요해요.` },
    r.ending.length > 0 && h('div', { class: 'box' }, listOf(endingOrder(r).map((x) => detailRow(x, r, go, { ends: true })))));
}

export function closedScreen({ r, go }) {
  return frame({ field: 'closed', title: FIELDS.closed.name, subtitle: '지난 신청 시기를 보고 미리 준비하세요.' },
    r.hard.length > 0 && section('답한 내용으로는 어려워 보여요', listOf(r.hard.map((x) => detailRow(x, r, go)))),
    r.closed.length > 0 && h('div', { class: 'box' }, listOf(closedOrder(r).map((x) => detailRow(x, r, go, { when: true })))));
}

// ── 지원 상세: 받는 것, 신청, 확인할 것, 맞는 조건, 공고 문장, 전화 ──

// 받는 것과 신청이 둘 다 짧으면 나란히, 길면 위아래로 둔다. 긴 낱말이 있으면 낱말 중간에서 줄이 바뀌므로 위아래로 둔다.
const fitsHalf = (text) => text.length <= 34 && text.split(/\s/).every((word) => word.length <= 7);

// 링크 줄의 그림: 분야의 색, 앱의 수달, 지원의 아이콘. 포스터는 써도 된다는 근거가 있는 것을 찾지 못해 쓰지 않는다.
// 기관이 쓰지 않은 글은 살펴보라는 뜻으로 갸웃하는 수달, 행사는 손을 흔드는 수달, 나머지는 종이를 든 수달.
const OTTERS = { look: [382, 480], hello: [493, 480], paper: [267, 299] };
function linkPicture(x, link) {
  const pose = link.official ? (x.field === 'culture' ? 'hello' : 'paper') : 'look', [width, height] = OTTERS[pose];
  return h('span', { class: 'link-picture', 'aria-hidden': 'true' }, h('img', { src: `/images/otter_${pose}.webp`, alt: '', width, height }), h('span', { class: 'link-badge' }, icon(x.icon)));
}

export function itemScreen({ r, id, plan, go, act }) {
  const x = r.find(id);
  if (!x) {
    return frame({ field: 'closed', title: '지금은 볼 수 없는 지원이에요' },
      h('p', {}, '조건이나 날짜, 지원 내용이 바뀌어서 내 목록에서 빠졌어요. 뒤로 가서 다른 지원을 살펴보세요.'));
  }
  const event = x.field === 'culture', { parentAge } = r.answers;
  const when = words(whenText(x, r.today)), big = x.amount === x.get ? '' : x.amount;
  const fact = (name, value, title, more) => h('section', { class: 'box fact' }, h('h2', {}, name), title && h('b', {}, words(title)), h('p', {}, words(value)), more);
  const others = conflictsOf(x, r), p = plan.of(id);

  const chip = !x.open ? x.closedText : x.hard ? '어려워 보여요' : VERDICT[x.verdict].long;
  const subtitle = [
    x.who && h('span', {}, `${parentAge === null ? '' : `${parentAge}세 `}${kinObject(x.who)} 위한 지원이에요. `),
    x.aside && h('span', {}, LOAN[x.loan].sentence),
  ].filter(Boolean);
  const link = linkOf(x);
  const open = (look, ...inside) => h('a', { class: look, href: link.url, target: '_blank', rel: 'noopener noreferrer' }, inside, h('span', { class: 'hidden' }, ' (새 창)'));
  // 큰 버튼은 하나만: 담기 전에는 담기, 담은 뒤에는 공고나 안내
  const put = (stage, text, done) => h('button', { type: 'button', class: 'big', 'data-key': 'put', onclick: () => act.move(x, stage, done) }, text);
  let bottom = open('big', link.title);
  if (!event && !p && x.open) bottom = put('picked', '내 계획에 담기', '내 계획에 담았어요.');
  else if (!event && !p && x.opens.length) bottom = put('later', '다음에 다시 보기로 담기', '다음에 열릴 때쯤 내 계획에서 알려드릴게요.');
  const { places, center, gu } = placesOf(x, r.answers);
  const contact = !event && rowButton({ key: 'write', onPress: () => go({ step: 'letterWrite', id }) }, h('span', { class: 'row-text' }, h('b', {}, '문의 글 써 주기'), h('small', {}, '이메일, 문자, 전화할 때 읽을 말')), icon('next'));
  const checked = [x.source && `${x.source}로만 확인했어요.`, x.note, event ? '일정은 바뀔 수 있어요.' : LAST_WORD];

  return frame({
    field: x.field, title: x.name,
    subtitle: subtitle.length > 0 && subtitle,
    chip: chip && h('span', { class: `chip${x.open && !x.hard && x.verdict === 'check' ? ' check' : ''}` }, chip),
    bottom,
  },
  x.hard && h('section', { class: 'box warn' }, h('h2', {}, '답한 내용으로는 어려워 보여요'), h('p', {}, words(x.hard))),
  h('div', { class: `facts${fitsHalf(x.get) && fitsHalf(when) ? ' beside' : ''}`, 'data-field': x.field },
    fact(event ? '장소와 요금' : '받는 것', x.get, big), fact(event ? '기간' : '신청', when)),
  h('section', { class: 'box line', 'data-key': 'link', 'data-field': x.field }, open('row', linkPicture(x, link), h('span', { class: 'row-text' }, h('b', {}, link.title), h('small', {}, link.from), link.note && h('small', {}, link.note)), icon('next'))),
  x.facts.length > 0 && section('내 답으로 더 자세히', h('ul', { class: 'dots' }, x.facts.map((f) => h('li', {}, words(f.text), ' ',
    h('a', { class: 'from', href: f.url, target: '_blank', rel: 'noopener noreferrer' }, f.name, h('span', { class: 'hidden' }, ' (새 창)')))))),
  others.length > 0 && h('section', { class: 'box warn' }, h('h2', {}, '같이 못 받아요'),
    h('ul', { class: 'dots' }, others.map((o) => h('li', {}, words(`${o.name}${o.open ? '' : ' (지금은 접수가 끝났어요)'}`)))),
    compareRows(others.map((o) => [x, o]), go, { other: true })),
  hasCourses(x) && h('div', { class: 'box line' }, coursesRow(r, go)),
  p && h('div', { class: 'box line' }, rowButton({ key: 'plan', onPress: () => go({ step: 'planItem', id }) },
    h('span', { class: 'row-text' }, h('b', {}, p.stage === 'picked' ? '내 계획에 담았어요' : STAGE[p.stage])), h('span', { class: 'mark-text' }, '내 계획에서 보기'), icon('next'))),
  !x.open && x.opens.length > 0 && fact('지난 신청', openedText(x.opens.at(-1))),
  askSections({ r, x, keep: plan.ids, answer: (edit, text) => act.answer(id, edit, text), contact }),
  x.yes.length > 0 && section('맞는 조건', marks(x.yes, true)),
  x.quote && !x.quoteRepeats && section('공고에 적힌 문장', h('blockquote', {}, words(x.quote))),
  phoneSection(x),
  (places.length > 0 || center) && section(event ? '찾아가는 길' : '찾아갈 곳', places.map(placeBox),
    center && rowButton({ key: 'center', onPress: () => act.center(gu) }, icon('home'), h('span', { class: 'row-text' }, h('b', {}, `${gu ? `${gu} ` : ''}주민센터 찾기`), h('small', {}, '동을 고르면 주소와 전화번호, 지도가 나와요')), icon('next')),
    !event && h('p', { class: 'note-in' }, '가기 전에 전화로 여는 시간과 준비물을 물어보세요.')),
  h('p', { class: 'note' }, checked.filter(Boolean).join(' ')));
}

// ── 내 조건: 고른 답을 모아 보고 하나씩 바꾼다 ──

export function mineScreen({ a, r, edit, finish, forget, again }) {
  const row = (step, value, empty) => rowButton({ key: step, onPress: () => edit(step) },
    h('span', { class: 'row-name' }, STEPS[step].label), h('span', { class: `row-text${empty ? ' empty' : ''}` }, value), icon('next'));
  const rows = FLOW.slice(1).filter((step) => step !== 'priority').map((step) => {
    const empty = STEPS[step].missing(a).length > 0;
    return row(step, empty ? '아직 안 골랐어요' : STEPS[step].value(a), empty);
  });
  if (r) rows.push(row('priority', priorityText(r), false));

  const ask = h('dialog', { 'aria-labelledby': 'ask' },
    h('h2', { id: 'ask' }, '모두 지울까요?'),
    h('p', {}, '고른 조건과 내 계획이 모두 지워지고 처음 화면으로 돌아가요. 되돌릴 수 없어요.'),
    h('div', { class: 'dialog-buttons' },
      h('button', { type: 'button', onclick: () => ask.close() }, '그대로 두기'),
      h('button', { type: 'button', class: 'danger', onclick: forget }, '모두 지우기')));
  return frame({
    field: 'closed', title: '내 조건', subtitle: '눌러서 바꿀 수 있어요.',
    bottom: h('button', { type: 'button', class: 'big', onclick: finish }, firstMissing(a) === null ? '추천 혜택 보기' : '남은 질문에 답하기'),
  },
  h('div', { class: 'box' }, listOf(rows)),
  r && h('div', { class: 'box line' }, rowButton({ key: 'again', onPress: again }, h('span', { class: 'row-text' }, h('b', {}, '추천 다시 받기')), icon('next'))),
  h('p', { class: 'note' }, '고른 내용은 이 기기에만 저장해요. 생년월일과 교육, 보증금, 한부모인지, 혼인신고 시기, 해당하는 상황처럼 민감할 수 있는 답은 저장하지 않아요. 채팅으로 물어볼 때는 나이와 구를, AI에게 추천을 물어볼 때는 나이대와 구, 지원 목록을 보내요.'),
  h('button', { type: 'button', class: 'danger', onclick: () => ask.showModal() }, '저장한 내용 모두 지우기'), ask);
}
