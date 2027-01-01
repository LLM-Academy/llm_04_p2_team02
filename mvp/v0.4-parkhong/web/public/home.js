// 타일 메인화면. 중요한 분야일수록 크게 놓인다. (app/lib/ui/home/main_page.dart, tile_grid.dart를 옮김)
// 무엇을 어디에 놓는지는 rules/tiles.js가, 타일 안의 모습은 ui/tile.js가 정한다.
import { STAGE_NAMES, chatLink, tagsOf } from './rules/answers.js';
import { etcItems, halfRow, homeState, planHome, tapOf } from './rules/tiles.js';
import { words } from './rules/words.js';
import { h, icon } from './ui/dom.js';
import { FIELDS } from './ui/fields.js';
import { logo } from './ui/parts.js';
import { turnDots } from './ui/slide.js';
import { fillTile, makeRuler } from './ui/tile.js';

const GAP = 8; // 타일 사이
const LOW = matchMedia('(max-height: 499px) and (min-width: 560px)'); // 눕힌 폰
const still = matchMedia('(prefers-reduced-motion: reduce)');

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

// 한 칸의 크기. 폭은 화면에 맞추고, 높이는 화면에 남는 만큼(room) 채운다. 너무 납작하거나 길쭉해지면 멈춘다.
function sizesOf(cols, rows, width, room) {
  const base = rem(), scale = base / 16, u = (width - GAP * (cols - 1)) / cols, most = Math.max(...rows);
  const least = (cols === 6 ? 50 : 66) * scale, tallest = Math.max(least, u * (cols === 6 ? 1.8 : 1.2));
  const height = Math.min(tallest, Math.max(least, (room + GAP) / most - GAP));
  // 양옆으로 나눴을 때 줄이 적은 쪽은 칸을 더 높여서 아래를 맞춘다.
  const heights = rows.map((n) => Math.min(tallest * 1.4, Math.max(height, (most * (height + GAP)) / n - GAP)));
  // 타일이 커지면 글자와 그림도 함께 키운다.
  const grown = cols === 6 ? Math.min(u / 54.6, height / 62) : Math.min(u / 70, height / 66);
  return { heights, k: Math.max(scale, Math.min(grown, 1.6)) };
}

// view.open은 펼친 타일의 이름. 다른 화면에 다녀와도 그대로 두려고 app.js가 가지고 있는다.
export function homeScreen({ a, r, demo, plan, todos, go, turn: turnTo, view }) {
  const s = homeState(r, plan, todos.done);
  const grid = h('div', { class: 'tiles' });
  const page = h('div', { class: 'page list home', onplaced: () => { draw(); watch(); } },
    h('div', { class: 'body' }, h('div', { class: 'home-in' },
      h('header', { class: 'me' }, logo(),
        h('h1', { id: 'title', class: 'hidden', tabindex: -1 }, `살펴볼 지원 ${r.now.length}건. ${[...tagsOf(a), STAGE_NAMES[a.stage]].filter(Boolean).join(', ')}`),
        h('button', { type: 'button', class: 'pill-button', 'data-key': 'mine', onclick: () => go({ step: 'mine' }) }, '조건 바꾸기')),
      grid,
      h('button', { type: 'button', class: 'letter-bar', 'data-key': 'letter', onclick: () => go({ step: 'letter' }) },
        icon('camera'), h('b', {}, '공문 사진 쉽게 풀기'), h('small', {}, '中文 · Tiếng Việt'), icon('next')),
      h('footer', { class: 'home-foot' },
        h('p', {}, '최종 자격은 담당 기관이 정합니다.'),
        h('button', { type: 'button', class: 'pill-button', 'data-key': 'list', onclick: () => turnTo('list') }, '리스트로 보기')))),
    turnDots('home'));

  let peek = null; // 설명을 보이는 중인 타일. 다른 화면에 다녀오면 앞면으로 돌아온다.
  let shown = []; // 지금 그려진 타일들 { tile, button, k, ruler }

  // ── 놓기 ──

  function draw() {
    grid.replaceChildren();
    const width = grid.clientWidth, room = grid.clientHeight;
    if (!width) return;
    // 글자가 큰 화면과 아주 좁은 화면은 4칸
    const cols = a.age >= 65 || width < 310 || rem() / 16 > 1.25 ? 4 : 6;
    const home = planHome(s, cols), half = LOW.matches ? halfRow(home) : 0, sides = half ? 2 : 1;
    const rows = half ? [half, home.rows - half] : [home.rows];
    const { heights, k } = sizesOf(cols, rows, (width - GAP * (sides - 1)) / sides, room);
    grid.style.setProperty('--z', `${k * 16}px`);
    grid.classList.toggle('split', half > 0);

    if (!home.tiles.some((t) => t.key === view.open && tapOf(s, t) === 'expand')) view.open = null;
    shown = [];
    const parts = rows.map((_, side) => {
      const part = h('div', { class: 'tile-part' });
      part.style.setProperty('--columns', cols);
      return { part, tiles: home.tiles.filter(({ cell }) => (half > 0 && cell[1] > half ? 1 : 0) === side).map((tile) => ({ tile, row: tile.cell[1] - (side ? half : 0) })) };
    });
    grid.append(...parts.map(({ part }) => part));
    const ruler = makeRuler(grid);

    for (const [side, { part, tiles }] of parts.entries()) {
      const open = tiles.find(({ tile }) => tile.key === view.open);
      let cut = open ? open.row + open.tile.cell[3] : Infinity;
      // 옆의 큰 타일을 가르지 않는 줄까지 내려서 펼친다.
      while (open && tiles.some(({ tile, row }) => row < cut && row + tile.cell[3] > cut)) cut += 1;
      const template = Array.from({ length: rows[side] }, () => `${heights[side]}px`);
      if (open) template.splice(cut - 1, 0, 'auto');
      part.style.setProperty('grid-template-rows', template.join(' '));

      for (const { tile, row } of tiles) {
        const [x, , w, high] = tile.cell, button = makeTile(tile);
        button.style.setProperty('grid-area', `${row + (row >= cut ? 1 : 0)} / ${x} / span ${high} / span ${w}`);
        button.classList.toggle('dim', view.open !== null && view.open !== tile.key);
        part.append(button);
        shown.push({ tile, button, k, ruler });
        if (tile.key === view.open) {
          const panel = makePanel(tile, part.clientWidth, k);
          panel.style.setProperty('grid-row', String(cut));
          part.append(panel);
        }
      }
    }
    for (const item of shown) fill(item);
  }

  const fill = ({ tile, button, k, ruler }) => fillTile(button, s, tile, { k, ruler, peeked: peek === tile.key, expanded: view.open === tile.key });

  // 화면 크기가 바뀌거나 글꼴이 늦게 오면 다시 놓는다. 누르던 곳과 보던 자리는 그대로 둔다.
  function redraw() {
    const body = page.querySelector('.body'), { scrollTop } = body, key = grid.contains(document.activeElement) && document.activeElement.dataset.key;
    draw();
    body.scrollTop = scrollTop;
    if (key) grid.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }
  function watch() {
    let last = `${innerWidth} ${innerHeight}`;
    const seen = new ResizeObserver(() => {
      if (!page.isConnected) seen.disconnect();
      else if (last !== (last = `${innerWidth} ${innerHeight}`)) redraw();
    });
    seen.observe(page);
    if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (page.isConnected) redraw(); });
  }

  // ── 누르기 ──

  function makeTile(tile) {
    const { key, kind } = tile, tap = tapOf(s, tile);
    const look = { class: `tile tile-${kind}`, 'data-key': `tile ${key}`, 'data-field': kind === 'field' ? (key === 'today' ? 'plan' : key) : false };
    if (kind === 'chat') return h('a', { ...look, href: chatLink(a, demo) });
    return h('button', {
      ...look, type: 'button', onclick: () => press(tile),
      ...(tap === 'expand' && { 'aria-expanded': String(view.open === key) }), ...(tap === 'peek' && { 'aria-live': 'polite' }),
    });
  }

  function press(tile) {
    const tap = tapOf(s, tile), { key } = tile;
    if (tap === 'expand') return toggle(key);
    if (tap === 'peek' && peek !== key) return turn(tile);
    return leave(tile);
  }

  // 설명으로 뒤집는다. 먼저 뒤집어 둔 타일과 펼친 묶음은 되돌린다.
  function turn(tile) {
    const before = peek;
    peek = tile.key;
    if (view.open) {
      view.open = null;
      redraw();
    }
    for (const item of shown) if (item.tile.key === before || item.tile.key === peek) fill(item);
    const { button } = shown.find((item) => item.tile.key === peek);
    if (!still.matches) button.querySelector('.face').classList.add('turned');
  }

  function toggle(key) {
    view.open = view.open === key ? null : key;
    peek = null;
    redraw();
    grid.querySelector('.panel')?.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
  }

  function leave({ key }) {
    const list = r.inField(key);
    if (key === 'today') go({ step: 'item', id: s.pick.item.id });
    else if (key === 'plan') go({ step: 'plan' });
    else if (key === 'due') go({ step: 'ending' });
    else if (key === 'etc') openEtc(etcItems(s)[0]);
    else if (key !== 'culture' && list.length === 1 && !r.todosOf(key).length) go({ step: 'item', id: list[0].id });
    else go({ step: 'list', field: key }); // 분야 하나만 보는 화면이 없어, 리스트에서 그 분야를 펼쳐 맨 위에 보여준다
  }
  const openEtc = ({ field, item }) => go(item ? { step: 'item', id: item.id } : { step: 'list', field });

  // ── 펼친 묶음 ──

  function makePanel({ key }, width, k) {
    const kids = key === 'etc'
      ? etcItems(s).map((x) => ({ ...x, id: x.item?.id ?? x.field, open: () => openEtc(x) }))
      : r.inField(key).map((x) => ({ field: key, name: x.short, note: x.mark, icon: x.icon, id: x.id, open: () => go({ step: 'item', id: x.id }) }));
    const three = !(a.age >= 65 || kids.length === 2 || kids.length === 4) && (width - 40) / 3 >= 92 * k; // 좁으면 판정 글이 잘려서 두 칸으로
    const title = key === 'etc' ? `그 외 ${kids.length}가지` : `${FIELDS[key].name} ${kids.length}건`;
    const panel = h('div', { class: `panel${key === 'etc' ? ' plain-panel' : ''}`, 'data-field': key, role: 'group', 'aria-label': title },
      h('div', { class: 'panel-head' }, h('b', {}, title), h('button', { type: 'button', onclick: () => { toggle(key); grid.querySelector(`[data-key="tile ${key}"]`).focus({ preventScroll: true }); } }, '접기')),
      h('div', { class: 'kids' }, kids.map((x) => h('button', { type: 'button', class: 'kid', 'data-field': x.field, 'data-key': `kid ${x.id}`, onclick: x.open },
        h('span', { class: 'tile-round' }, icon(x.icon)), h('b', {}, words(x.name)), h('span', {}, x.note)))));
    panel.style.setProperty('--kids', three ? 3 : 2);
    return panel;
  }

  return page;
}
