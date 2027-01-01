// 타일 한 칸의 모습. 무엇을 적을지는 rules/tiles.js가 정하고, 여기서는 타일의 크기에 맞게 그리기만 한다.
// (app/lib/ui/home/tiles.dart의 TileFace, IconCells를 옮김)
import { STAGE_NAMES } from '../rules/answers.js';
import { briefOf, countText, etcItems, planItems, planState, tapOf } from '../rules/tiles.js';
import { addDays, monthDay } from '../rules/util.js';
import { plainDates, words } from '../rules/words.js';
import { h, icon, lines } from './dom.js';
import { FIELDS } from './fields.js';

const NAMES = { plan: '내 계획', today: '오늘의 추천' };
const nameOf = (key) => NAMES[key] ?? FIELDS[key].name;
const GAP = 5; // 아이콘 칸 사이

// 보통 크기에서의 px로 글자 크기를 적는다. 타일이 커지면(--z) 함께 커진다.
const text = (size, look, ...children) => {
  const element = h('span', { class: look }, children);
  element.style.setProperty('font-size', `${size / 16}em`);
  return element;
};

// 글의 폭과 높이를 재는 자. host 안에 보이지 않는 글 하나를 두고 잰다.
export function makeRuler(host) {
  const probe = h('span', { class: 'ruler', 'aria-hidden': 'true' });
  host.append(probe);
  const put = (value, size, look, width) => {
    probe.className = `ruler ${look}`;
    probe.textContent = words(value);
    probe.style.setProperty('font-size', `${size / 16}em`);
    probe.style.setProperty('width', width ? `${width}px` : 'max-content');
    return probe.getBoundingClientRect();
  };
  return {
    wide: (value, size, look) => (value ? Math.ceil(put(value, size, look).width) : 0),
    tall: (value, size, look, width) => (value ? put(value, size, look, width).height : 0),
  };
}

// 넉넉한 것부터 하나씩 넣어 보고, 자리(slot)에 들어가는 첫 모습을 남긴다. 글씨를 줄이지 않고 내용을 줄인다.
function fitFirst(slot, looks) {
  for (const look of looks) {
    slot.replaceChildren(...[look()].flat(Infinity).filter(Boolean));
    if (slot.scrollHeight <= slot.clientHeight + 1 && slot.scrollWidth <= slot.clientWidth + 1) return;
  }
}

// ── 지원마다 한 칸씩 꽉 채우기 ──

// items는 { icon, name, field(칸의 색), strong }. 이름은 모든 칸에 같은 모양으로 들어갈 때만 적고, 다 넣지 못하면 마지막 칸에 나머지 수를 적는다.
function iconCells(items, width, height, { k, ruler }) {
  const n = items.length;
  const cols = Math.max(1, Math.floor((width + GAP) / (37 * k + GAP))), rows = Math.max(1, Math.floor((height + GAP) / (30 * k + GAP)));
  const shown = n <= cols * rows ? n : cols * rows - 1, rest = n - shown, count = shown + (rest > 0 ? 1 : 0);
  // 칸이 정사각형에 가까워지는 줄 수
  let folds = 1, best = Infinity;
  for (let i = 1; i <= rows && i <= count; i += 1) {
    const across = Math.ceil(count / i);
    if (across > cols) continue;
    const shape = ((width + GAP) / across - GAP) / ((height + GAP) / i - GAP) / 1.25, cost = shape > 1 ? shape : 1 / shape;
    if (cost < best) [folds, best] = [i, cost];
  }
  const across = Math.ceil(count / folds), w = (width + GAP) / across - GAP - 8, tall = (height + GAP) / folds - GAP - 6;
  const longest = Math.max(...items.slice(0, shown).map((x) => (x.name ? ruler.wide(x.name, 14, 'semi') + 2 : Infinity)));
  let look = '';
  if (rest === 0 && w >= 22 * k + 6 + longest && tall >= 17 * k) look = ' beside';
  else if (rest === 0 && w >= longest && tall >= 39 * k) look = ' below';

  const cells = items.slice(0, shown).map((x) => h('span', { class: `cell${look}${x.strong ? ' strong' : ''}${x.field ? ' tinted' : ''}`, 'data-field': x.field }, icon(x.icon), look && text(14, 'semi', words(x.name))));
  if (rest > 0) cells.push(h('span', { class: 'cell rest' }, text(14, 'semi', `+${rest}`)));
  return h('span', { class: 'cells' }, Array.from({ length: folds }, (_, i) => h('span', { class: 'cell-row' }, cells.slice(i * across, (i + 1) * across))));
}

// ── 조각 ──

const round = (name, field) => h('span', { class: 'tile-round', 'data-field': field }, icon(name));
const pill = (value, look, name) => h('span', { class: `tile-pill ${look}` }, name && icon(name), text(14, 'semi', value));

// 누르면 생기는 일의 표시
function mark(tap, expanded) {
  if (tap === 'go') return null;
  return h('span', { class: `tile-mark${expanded ? ' up' : ''}` }, icon(tap === 'peek' ? 'next' : 'down'));
}

// 타일의 아래 줄: 이름, 건수, 표시. 폭이 두 칸이거나 자리가 모자라면 이름이 잘리지 않게 숫자만 적는다.
function foot(name, count, { tap, expanded, width, k, ruler, narrow }) {
  const counts = [!narrow && count, count.replace(/건$/, ''), count.replace(/\D/g, '')].filter(Boolean), end = 5 * k + (tap === 'go' ? 0 : 16 * k);
  // 숫자까지 빠질 만큼 좁으면 이름을 조금 줄인다.
  const [size, short] = [15, 14].flatMap((n) => counts.map((t) => [n, t])).find(([n, t]) => ruler.wide(name, n, 'bold tile-name') + ruler.wide(t, 14.5, 'semi') + end <= width) ?? [15, ''];
  return h('span', { class: 'tile-foot' }, text(size, 'bold tile-name', name), text(14.5, 'semi', short), mark(tap, expanded));
}

// ── 채팅 ──

function chatFace(tile, { height, width, k, ruler }) {
  const face = (size) => {
    const image = h('img', { class: 'chat-face', src: '/images/otter_chat.webp', alt: '' });
    for (const side of ['width', 'height']) image.style.setProperty(side, `${size}px`);
    return image;
  };
  // 4칸에서는 얼굴 옆에 말풍선으로 한 줄
  if (tile.cell[3] === 1) return h('span', { class: 'face chat-row' }, face(38 * k), h('span', { class: 'bubble' }, text(14, 'bold', '채팅으로 물어보기')));
  const size = Math.min(width - 30, height - 24 - ruler.tall('채팅으로', 17, 'bold tight', width) * 2 - 14, 72 * k);
  return h('span', { class: 'face chat-tall' }, size >= 40 && face(size), text(17, 'bold tight', lines('채팅으로\n물어보기')));
}

// ── 곧 끝나는 지원 ──

function dueFace(s, { peeked }) {
  const { r } = s, sameDay = new Set(r.ending.map((x) => x.endsOn.getTime())).size === 1;
  return h('span', { class: 'face flat' },
    pill(monthDay(addDays(r.today, r.daysLeft)), 'apricot'),
    peeked
      ? text(14, 'semi grow two-lines', words(r.ending.map((x) => x.short).join(', ')))
      : text(16, 'bold grow', words(`${sameDay ? '' : '곧 '}끝나는 지원 ${r.ending.length}건`)),
    text(peeked ? 15 : 17, 'bold keep', peeked ? '모두 보기' : r.daysLeft === 0 ? '오늘' : `D-${r.daysLeft}`), mark('peek'));
}

// ── 그 외: 지원이 하나뿐인 분야와 문화. 칸의 색은 그 분야의 색 ──

function etcFace(s, view) {
  const all = etcItems(s);
  if (all.length === 1) {
    const [x] = all;
    return h('span', { class: 'face flat' }, round(x.icon, x.field), h('span', { class: 'grow' }, text(16, 'bold', words(x.name)), ' ', text(14, '', x.note)));
  }
  const width = view.width - 20, end = foot('그 외', String(all.length), { ...view, width: width - 2 });
  return h('span', { class: 'face group' }, iconCells(all, width, view.height - 18 - 33 * view.k, view), end);
}

// ── 분야: 설명할 글이 먼저이고, 남는 자리는 지원마다 한 칸씩 아이콘으로 꽉 채운다 ──

function groupFace(s, tile, view) {
  const { key, cell: [, , w0, h0] } = tile, { k, ruler } = view, list = s.r.inField(key), { label, value } = briefOf(s, key);
  const end = foot(nameOf(key), countText(s, key), { ...view, width: view.width - 22, narrow: w0 <= 2 });
  if (h0 === 1) return h('span', { class: 'face flat' }, round(FIELDS[key].icon), h('span', { class: 'grow' }, end));

  const items = list.length ? list.map((x) => ({ icon: x.icon, name: x.short })) : [{ icon: FIELDS[key].icon, name: '' }];
  const width = view.width - 20, height = view.height - 10 - 8 * k - 6 * k - 19 * k;
  if (!value) return h('span', { class: 'face group' }, iconCells(items, width, height, view), end);

  const inner = width - 4, least = 25 * k, sizes = h0 > 2 ? [19, 17, 15] : [17, 15];
  // 조금만 줄이면 한 줄이 되는 글은 줄여서 아이콘 칸의 자리를 남긴다.
  const size = sizes.find((n) => ruler.wide(value, n, 'bold tight') <= inner) ?? sizes[0];
  const tall = ruler.tall(value, size, 'bold tight', inner), labelTall = (t) => ruler.tall(t, 14, 'note-line', inner);
  // 자리가 모자라면 작은 설명을 먼저 뺀다. 금액은 무엇의 금액인지 알아야 해서 짧게라도 남긴다.
  const short = /[0-9만천] ?원/.test(value) ? label.replace('알아볼 ', '') : '';
  const said = [label, short].find((t) => labelTall(t) + tall + 7 + least <= height) ?? (tall + labelTall(short) <= height ? short : '');
  // 두 줄로 두면 칸이 들어갈 자리가 없을 때는 작은 설명을 값 옆에 한 줄로 둔다.
  const beside = said !== '' && height - labelTall(said) - tall - 7 < least && height - tall - 7 >= least
    && ruler.wide(said, 14, 'note-line') + 8 + ruler.wide(value, size, 'bold tight') <= inner;
  const room = height - (beside ? 0 : labelTall(said)) - tall - 7;
  const say = h('span', { class: `tile-text${beside ? ' beside' : ''}` }, said && text(14, 'note-line', words(said)), text(size, 'bold tight', words(value)));
  if (room >= least) return h('span', { class: 'face group' }, say, iconCells(items, width, room, view), end);
  // 칸이 들어갈 자리가 없으면 글만 둔다. 그래도 넘치면 작은 설명을 빼고 글씨를 15px까지 줄인다.
  const slot = h('span', { class: 'slot' }), face = h('span', { class: 'face group' }, slot, end);
  view.later(() => fitFirst(slot, [() => say, () => text(size, 'bold tight', words(value)), () => text(15, 'bold tight', words(value)), () => text(15, 'bold tight two-lines', words(value))]));
  return face;
}

// ── 맨 위 타일: 오늘의 추천이나 내 계획. 자리가 남으면 수달이 서 있다 ──

function topFace(s, { key }, { width, height, k, ruler }) {
  const { label, value, say } = briefOf(s, key), items = key === 'plan' ? planItems(s).map(([x]) => x) : [];
  const cells = items.length > 1, room = height - 32, wide = width > 300 * k;
  // 수달은 글이 들어갈 자리를 먼저 남기고 남는 만큼만 큰다. 넓은 타일에서는 글 오른쪽에 두고, 좁은 타일에서 아이콘 칸을 가리게 되면 뺀다.
  const valueTall = ruler.tall(value, 22, 'bold huge', width - 32), oneLine = ruler.tall('가', 22, 'bold huge', width - 32);
  const otter = Math.min(wide ? room * 0.8 : room - 88 * k - (valueTall - oneLine), width * 0.46, 112 * k), stands = otter >= 44 && (wide || !cells);
  const [w0, h0] = key === 'plan' ? [267, 299] : [382, 480], image = stands && h('img', { class: 'tile-otter', src: `/images/otter_${key === 'plan' ? 'paper' : 'look'}.webp`, alt: '' });
  const face = h('span', { class: 'face top-face' });
  if (stands) {
    image.style.setProperty('height', `${otter}px`);
    face.style.setProperty(wide ? 'padding-right' : '--otter', `${(otter * w0) / h0 + (wide ? 24 : 0)}px`);
  }
  const main = key === 'plan' ? items[0] : s.pick.item, slot = h('span', { class: 'slot' });
  // 오늘의 추천은 첫 문장만 적는다. 나머지는 누르면 보인다.
  const line = cells ? '' : key === 'today' ? `${say.split('. ')[0].replace(/\.$/, '')}.` : say;
  const head = () => pill(words(label), '', stands && main?.icon);
  face.fit = () => fitFirst(slot, [
    () => [head(), text(22, 'bold huge', words(value)), line && text(14.5, '', words(line))],
    () => [head(), text(22, 'bold huge', words(value))],
    () => [head(), text(18, 'bold huge two-lines', words(value))],
    () => [head(), text(17, 'bold huge one-line', words(value))],
  ]);
  face.append(...[
    slot,
    cells && h('span', { class: 'plan-cells' }, iconCells(items.map((x, i) => ({ icon: x.icon, name: x.short, strong: i === 0 })), width - 32 - (wide && stands ? (otter * w0) / h0 + 8 : 0), 34 * k, { k, ruler })),
    h('span', { class: 'top-foot' }, !stands && !cells && main && round(main.icon), text(16.5, 'bold', nameOf(key), cells && ` ${countText(s, key)}`), h('span', { class: 'tile-mark' }, icon('next'))),
    image,
  ].filter(Boolean));
  return face;
}

// ── 처음 눌렀을 때 나오는 설명. 들어가는 만큼만 보여준다 ──

function backFace(s, { key, cell: [, , , h0] }, { k }) {
  const { r } = s, plan = key === 'plan', low = h0 < 3, todos = r.todosOf(key), { label, say, split } = briefOf(s, key);
  const list = plan ? planItems(s).map(([x]) => x) : key === 'today' ? [s.pick.item] : r.inField(key), one = !plan && !todos.length && list.length === 1;
  let head = r.rank.some((x) => x.field === key) ? r.whyOf(key) : say;
  if (plan) head = s.questions.length ? '오늘 확인할 것부터' : '진행 중인 지원';
  else if (todos.length) head = `${STAGE_NAMES[r.answers.stage]} 할 일`;
  else if (split.length) head = label;
  const top = () => text(low ? 14 : 14.5, 'note-line back-head', words(head));
  // 앞면에 이미 나온 이유(머리글)를 먼저 뺀다.
  const both = (body) => [() => [top(), body()], body];
  const clamp = (value, size, n, look = '') => {
    const element = text(size, `clamp ${look}`, words(value));
    element.style.setProperty('-webkit-line-clamp', n);
    return element;
  };

  let looks;
  if (one) {
    const [x] = list;
    looks = [...(low ? [] : [[3, 2], [2, 2], [2, 1]]), [2, 0], [1, 0]].flatMap(([get, days]) =>
      both(() => [clamp(x.name, low ? 15.5 : 18, 2, 'bold'), clamp(x.get, 14.5, get), days > 0 && clamp(plainDates(x.when), 14.5, days)]));
  } else if (todos.length) {
    // 아직 하지 않은 일부터
    const order = [false, true].flatMap((done) => todos.map((t, i) => [t, i]).filter(([, i]) => s.isDone(i) === done).map(([t]) => [t, done]));
    looks = order.map((_, i) => order.length - i).flatMap((n) => both(() => [
      ...order.slice(0, n).map(([t, done]) => text(14.5, `back-todo${done ? ' done' : ''}${low ? ' one' : ''}`, h('span', {}, words(t)))),
      n < order.length && text(14.5, 'back-todo rest', `그 밖에 ${order.length - n}가지`),
    ]));
  } else if (split.length) {
    const names = (items) => words(items.map((x) => x.short).join(', '));
    looks = [
      ...[split.length > 1 ? 2 : 3, 1].flatMap((n) => both(() => split.map(([name, items]) => [text(low ? 15 : 16, 'bold', `${name} ${items.length}건`), clamp(items.map((x) => x.short).join(', '), 14, n)]))),
      // 낮은 타일에서는 한 묶음을 한 줄로
      () => split.map(([name, items]) => h('span', { class: 'back-split' }, text(15, 'bold', `${name} ${items.length}건`), ' ', text(14, '', names(items)))),
    ];
  } else {
    const tail = (x) => (plan ? planState(s, x) : s.isGot(x) ? '받았어요' : x.amount || x.tag || x.mark);
    const most = Math.min(list.length, low ? 3 : 4);
    looks = Array.from({ length: most }, (_, i) => most - i).flatMap((n) => both(() => list.slice(0, n).map((x) =>
      h('span', { class: 'back-row' }, icon(x.icon), text(15, 'semi grow one-line', words(x.short)), text(14, 'keep', words(tail(x)))))));
  }
  const slot = h('span', { class: 'slot' }), more = one ? '자세히 보기' : todos.length ? '모두 보기' : `${list.length}${key === 'culture' ? '개' : '건'} 모두 보기`;
  const face = h('span', { class: `face peeked${low ? ' low' : ''}` }, slot,
    h('span', { class: 'tile-foot' }, text(low ? 14 : 15, 'semi tile-name', nameOf(key)), text(low ? 14 : 15, '', more), h('span', { class: 'tile-mark' }, icon('next'))));
  face.fit = () => fitFirst(slot, looks);
  return face;
}

// ── 그리기 ──

// button 안을 채운다. button은 이미 제자리에 놓여 있어야 크기에 맞출 수 있다.
export function fillTile(button, s, tile, { k, ruler, peeked = false, expanded = false }) {
  const waiting = [];
  const view = { k, ruler, peeked, expanded, tap: tapOf(s, tile), width: button.clientWidth, height: button.clientHeight, later: (work) => waiting.push(work) };
  const make = { chat: () => chatFace(tile, view), due: () => dueFace(s, view), etc: () => etcFace(s, view) }[tile.kind]
    ?? (peeked ? () => backFace(s, tile, view) : tile.key === 'plan' || tile.key === 'today' ? () => topFace(s, tile, view) : () => groupFace(s, tile, view));
  const face = make();
  face.setAttribute('aria-hidden', 'true');
  button.replaceChildren(h('span', { class: 'hidden' }, peeked ? peekLabel(s, tile) : tileLabel(s, tile)), face);
  face.fit?.();
  for (const work of waiting) work();
}

// ── 화면 읽기로 들려줄 말 ──

function tileLabel(s, tile) {
  const { r } = s, { key } = tile, hint = tapOf(s, tile) === 'peek' ? '. 누르면 설명이 나와요' : '';
  if (key === 'chat') return '채팅으로 물어보기';
  if (key === 'due') return `${r.endingTitle} ${r.ending.length}건${hint}`;
  if (key === 'etc') {
    const all = etcItems(s);
    return [all.length > 1 && `그 외 ${all.length}가지`, ...all.map((x) => `${x.name} ${x.note}`)].filter(Boolean).join(', ');
  }
  const { label, value, say } = briefOf(s, key);
  return [nameOf(key), key !== 'today' && countText(s, key), label, value, say].filter(Boolean).join('. ') + hint;
}

function peekLabel(s, { key }) {
  const { r } = s, todos = r.todosOf(key);
  const list = { due: () => r.ending, plan: () => planItems(s).map(([x]) => x), today: () => [s.pick.item] }[key]?.() ?? r.inField(key);
  let body = list.map((x) => x.short).join(', ');
  if (todos.length) body = todos.join(', ');
  else if (list.length === 1) body = [list[0].name, list[0].get, plainDates(list[0].when)].join('. ');
  return `${key === 'due' ? r.endingTitle : nameOf(key)}. ${body}. 한 번 더 누르면 이동해요`;
}
