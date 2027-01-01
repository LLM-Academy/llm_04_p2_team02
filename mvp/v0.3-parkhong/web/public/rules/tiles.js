// 타일 메인화면의 규칙: 무엇을 어디에 얼마나 크게 놓고, 무슨 말을 적고, 누르면 무슨 일이 생기는지. 화면은 home.js에 있다.
// (app의 domain/tile_layout.dart, result.dart의 plan, daily.dart, state/brief.dart, ui/home/tiles.dart의 규칙을 옮김)
import { kinObject } from './answers.js';
import { STAGE, dDay, dueOf, nextOpening, nextText, nextUp, questionOf } from './plan.js';
import { pickFirst } from './review.js';
import { compareVerdict } from './support.js';
import { addDays, dayNumber, daysBetween, won } from './util.js';
import { openedText } from './words.js';

// ── 타일의 자리 ──

// 칸은 [왼쪽 칸(1부터), 위 칸(1부터), 폭, 높이]. 줄 묶음은 [높이, 칸들].
const BLOCKS = {
  6: [
    [3, [[1, 1, 4, 3], [5, 1, 2, 3]]],
    [3, [[1, 1, 3, 3], [4, 1, 3, 3]]],
    [2, [[1, 1, 6, 2]]],
    [2, [[1, 1, 4, 2], [5, 1, 2, 2]]],
    [2, [[1, 1, 3, 2], [4, 1, 3, 2]]],
    [2, [[1, 1, 2, 2], [3, 1, 2, 2], [5, 1, 2, 2]]],
    [1, [[1, 1, 6, 1]]],
    [1, [[1, 1, 3, 1], [4, 1, 3, 1]]],
  ],
  4: [
    [3, [[1, 1, 4, 3]]],
    [2, [[1, 1, 4, 2]]],
    [2, [[1, 1, 2, 2], [3, 1, 2, 2]]],
    [1, [[1, 1, 4, 1]]],
  ],
};
const areaOf = ([, , w, h]) => w * h;

// 추천 비율(weights, 큰 것부터)과 가장 비슷한 크기가 되도록 줄 묶음을 쌓아 본다. cols는 6, 글자가 큰 화면은 4.
export function layoutTiles(weights, cols) {
  let best = { cells: [], rows: 0 }, bestCost = Infinity;
  if (!weights.length) return best;
  const sum = weights.reduce((a, b) => a + b, 0);

  const test = (blocks) => {
    const all = [];
    let rows = 0, flip = false;
    for (const [height, cells] of blocks) {
      // 맨 위의 큰 타일이 왼쪽이라, 큰 칸이 오른쪽, 왼쪽으로 번갈아 놓이게
      const even = cells.every((c) => areaOf(c) === areaOf(cells[0]));
      if (!even) flip = !flip;
      for (const [x, y, w, h] of cells) all.push([!even && flip ? cols + 2 - x - w : x, y + rows, w, h]);
      rows += height;
    }
    const cells = all.sort((a, b) => areaOf(b) - areaOf(a));
    if (cells[0][1] !== 1) return; // 가장 큰 종합 타일은 첫 줄에
    const total = cells.reduce((n, c) => n + areaOf(c), 0);
    // 보통 폰에서 한 화면을 채우는 네 줄쯤이 되게 한다. 4칸 화면은 어차피 길어서 줄이 적은 쪽이 낫다. 납작한 타일은 꼭 필요할 때만.
    let cost = (cols === 6 ? Math.abs(rows - 4) : rows) * 0.04 + cells.filter((c) => c[3] === 1).length * 0.3;
    cells.forEach((c, i) => { cost += Math.abs(areaOf(c) / total - weights[i] / sum); });
    if (cost < bestCost - 1e-9) {
      bestCost = cost;
      best = { cells, rows };
    }
  };
  const walk = (blocks, left, from) => {
    if (left === 0) test(blocks);
    else BLOCKS[cols].forEach((block, i) => { if (i >= from && block[1].length <= left) walk([...blocks, block], left - block[1].length, i); });
  };
  walk([], weights.length, 0);
  return best;
}

// ── 메인화면에 쓰는 지금 모습 ──

// done은 마친 할 일("이사 단계-번호")의 Set. top은 맨 위 왼쪽의 타일: 진행 중인 것이 있으면 plan, 없으면 today, 보여줄 것이 없으면 null.
export function homeState(r, plan, done = new Set()) {
  const { active, later, received } = plan.groups(r);
  const questions = [...active, ...later].filter(([x, p]) => questionOf(x, p, r.today) !== null);
  const pick = dailyPick(r, new Set(plan.ids));
  return {
    r, active, questions, received, pick,
    top: active.length || questions.length ? 'plan' : pick ? 'today' : null,
    isDone: (i) => done.has(`${r.answers.stage}-${i}`),
    isGot: (x) => plan.of(x.id)?.stage === 'done',
    planOf: (x) => plan.of(x.id),
  };
}

// 종합 타일로 보일 분야인지. 지원이 둘 이상이거나 할 일이 있어야 한다. 문화는 중요하다고 고른 사람에게만.
const isGroup = (r, { field, picked }) => (field === 'culture' ? picked : r.inField(field).length > 1 || r.todosOf(field).length > 0);

// "그 외"에 모을 분야: 지원이 하나뿐인 분야와 문화. 추천 순서대로이고 문화는 맨 뒤다.
function etcFields(r) {
  const left = r.rank.filter((x) => !isGroup(r, x) && r.inField(x.field).length > 0).map((x) => x.field);
  return [...left.filter((f) => f !== 'culture'), ...left.filter((f) => f === 'culture')];
}

// "그 외" 타일에 모은 것들. item이 없으면 문화다.
export const etcItems = ({ r }) => etcFields(r).map((field) => {
  if (field === 'culture') return { field, name: '문화', note: `행사 ${r.culture.length}개`, icon: 'ticket', item: null };
  const [x] = r.inField(field);
  return { field, name: x.short, note: x.mark, icon: x.icon, item: x };
});

// 메인화면의 타일들. key는 분야 이름이나 plan, today, chat, etc, due. 채팅은 늘 맨 위 타일의 오른쪽(4칸에서는 바로 아래)이다.
// kind: field(맨 위 타일과 분야), chat, etc(그 외), due(곧 끝나는 지원)
export function planHome(s, cols) {
  const { r, top, active } = s, tiles = [], add = (kind, key, cell) => tiles.push({ kind, key, cell });
  let y = 1;
  if (!top) {
    add('chat', 'chat', [1, y, cols, 1]);
    y += 1;
  } else if (cols === 6) {
    add('field', top, [1, y, 4, 3]);
    add('chat', 'chat', [5, y, 2, 3]);
    y += 3;
  } else {
    add('field', top, [1, y, cols, 3]);
    add('chat', 'chat', [1, y + 3, cols, 1]);
    y += 4;
  }

  // 진행 중인 지원이 있는 분야는 조금 커진다.
  const groups = r.rank.filter((x) => isGroup(r, x))
    .map(({ field, weight }) => ({ field, weight: weight + (active.some(([x]) => x.field === field) ? 20 : 0) }))
    .sort((a, b) => b.weight - a.weight);
  const { cells, rows } = layoutTiles(groups.map((g) => g.weight), cols), start = y - 1;
  groups.map(({ field }, i) => [field, [cells[i][0], cells[i][1] + start, cells[i][2], cells[i][3]]])
    .sort(([, a], [, b]) => a[1] - b[1] || a[0] - b[0])
    .forEach(([field, cell]) => add('field', field, cell));
  y += rows;

  const etc = etcFields(r).length;
  if (etc > 0) {
    const height = etc === 1 ? 1 : 2;
    add('etc', 'etc', [1, y, cols, height]);
    y += height;
  }
  if (r.ending.length) {
    add('due', 'due', [1, y, cols, 1]);
    y += 1;
  }
  return { tiles, rows: y - 1 };
}

// 눕힌 폰에서 판을 양옆으로 나눌 줄. 어떤 타일도 가르지 않으면서 위아래가 가장 비슷해지는 곳. 나눌 수 없으면 0.
export function halfRow({ tiles, rows }) {
  let best = 0;
  for (let row = 1; row < rows; row += 1) {
    if (tiles.some(({ cell: [, y, , h] }) => y <= row && y + h - 1 > row)) continue;
    if (best === 0 || Math.max(row, rows - row) < Math.max(best, rows - best)) best = row;
  }
  return best;
}

// ── 누르면 생기는 일. 타일에 그리는 표시도 이것으로 정해서, 표시와 동작이 어긋나지 않는다 ──

const PANEL_MAX = 9; // 그 자리에서 펼치는 가장 많은 수. 이보다 많으면 리스트에서 본다.

const canExpand = (r, field) => {
  const n = r.inField(field).length;
  return !['plan', 'today', 'culture'].includes(field) && !r.todosOf(field).length && n > 1 && n <= PANEL_MAX;
};

// peek(>): 설명이 나오고, 한 번 더 누르면 이동. expand(∨): 바로 밑에 펼쳐짐. go(표시 없음): 바로 이동.
export function tapOf(s, { kind, key, cell: [, , w, h] }) {
  if (kind === 'due') return 'peek';
  if (kind === 'etc') return etcItems(s).length > 1 ? 'expand' : 'go';
  if (kind === 'chat') return 'go';
  const big = w > 2 && h > 2;
  if (!big && canExpand(s.r, key)) return 'expand';
  return w > 2 && h > 1 ? 'peek' : 'go'; // 설명이 들어갈 자리가 없는 작은 타일은 바로 이동
}

// ── 오늘의 추천: 진행 중인 것이 없을 때 맨 위 타일에 보여줄 하나 ──

const fits = (x) => (x.verdict === 'ok' ? '고른 조건은 모두 맞아 보여요.' : `확인할 것이 ${x.ask.length}가지 있어요.`);

// skip은 이미 담거나 받은 지원의 번호. AI가 아니라 날짜와 규칙으로 고른다.
// 곧 끝나는 것(7일 안) → 이번 주에 새로 올라온 것 → 곧 열리는 것(14일 안) → 조건이 맞아 보이는 것
export function dailyPick(r, skip = new Set()) {
  const { today } = r, order = new Map(r.rank.map((x, i) => [x.field, i]));
  const open = r.now.filter((x) => !skip.has(x.id) && !x.elsewhere && order.has(x.field)).sort((a, b) => order.get(a.field) - order.get(b.field) || compareVerdict(a, b));
  const turn = (list) => list[dayNumber(today) % list.length];

  const ending = open.filter((x) => x.endsOn && daysBetween(today, x.endsOn) <= 7).sort((a, b) => a.endsOn - b.endsOn);
  if (ending.length) {
    // 같은 날 끝나는 것이 여럿이면 하루씩 돌아가며, 마지막 이틀에는 가장 앞의 것을 보여준다.
    const same = ending.filter((x) => x.endsOn.getTime() === ending[0].endsOn.getTime()), left = daysBetween(today, same[0].endsOn);
    const item = same[(left <= 1 ? 0 : left - 1) % same.length];
    return { item, kind: 'ending', label: '곧 끝나는 지원', reason: `${item.endsText(today)}. ${fits(item)}` };
  }

  const fresh = open.filter((x) => x.added && x.added <= today && daysBetween(x.added, today) < 7);
  if (fresh.length) {
    const item = turn(fresh);
    return { item, kind: 'fresh', label: '새로 올라온 지원', reason: `이번 주에 새로 올라왔어요. ${fits(item)}` };
  }

  // 지난번에 열린 날의 2주 전부터 1주 뒤까지
  const from = addDays(today, -7), until = addDays(today, 14);
  const opening = r.closed.filter((x) => !skip.has(x.id) && !x.aside && !x.hard)
    .map((item) => ({ item, next: nextOpening(item, from) }))
    .filter(({ next }) => next && next.expected <= until).sort((a, b) => a.next.expected - b.next.expected);
  if (opening.length) {
    const { item, next } = turn(opening), soon = next.expected > today;
    return { item, kind: soon ? 'opening' : 'maybeOpen', label: soon ? '곧 열릴 지원' : '지금쯤 열렸을 지원', reason: openedText(next.last) };
  }

  // 조건이 맞아 보이는 것을 날마다 하나씩. 세 건이 안 되면 확인할 것이 있는 지원으로 채운다.
  const all = pickFirst(r, skip, 20), ok = all.filter(({ item }) => item.verdict === 'ok').slice(0, 7);
  const fit = [...ok, ...all.filter(({ item }) => item.verdict !== 'ok').slice(0, Math.max(0, 3 - ok.length))];
  return fit.length ? { ...turn(fit), kind: 'fit', label: '오늘의 추천' } : null;
}

// ── 타일에 적을 말 ──

const countOf = (list) => `${list.length}건`;

// label 작은 글, value 큰 글(비어 있으면 아이콘 칸만), say 덧붙이는 말, split 노인복지의 무료·건강보험처럼 나눈 묶음 [[이름, 지원들]]
const brief = (label, value, { say = '', split = [] } = {}) => ({ label, value, say, split });
const splitText = (split) => split.map(([name, list]) => `${name} ${countOf(list)}`).join(' · ');

const ASKS = {
  start: () => '살펴보셨나요?',
  finish: () => '신청하셨나요?',
  missed: () => '신청하셨나요?',
  endsSoon: (x, today) => (daysBetween(today, x.endsOn) <= 1 ? x.endsText(today) : `${daysBetween(today, x.endsOn)}일 남았어요`),
  result: () => '결과를 확인해 보세요',
  contract: () => '서류를 챙기셨나요?',
  reopen: () => '새 공고를 확인해 보세요',
};

// 내 계획에 보일 차례: 오늘 확인할 것, 지금 할 것, 나머지
export function planItems({ active, questions }) {
  const list = [...questions, ...active.filter(([x]) => !questions.some(([q]) => q.id === x.id))];
  if (questions.length || list.length < 2) return list;
  const next = nextUp(list);
  return [next, ...list.filter((item) => item !== next)];
}

function planBrief({ r: { today }, active, questions, received }) {
  const say = received.length ? `${received.length + active.length}건 중 ${received.length}건 받았어요` : `${active.length}건 진행 중이에요`;
  if (questions.length) {
    const [x, p] = questions[0];
    return brief(`오늘 확인할 것 ${countOf(questions)}`, `${x.short} ${ASKS[questionOf(x, p, today)](x, today)}`, { say });
  }
  const [x, p] = nextUp(active);
  return brief(['다음 할 일', dDay(dueOf(x, p), today)].filter(Boolean).join(' · '), `${x.short} ${nextText(x, p, today)}`, { say });
}

// 분야마다 핵심 하나만 고른다. 확정하는 말로 읽히지 않게 "받을 수 있는" 대신 "알아볼"이라고 적는다.
export function briefOf(s, field) {
  const { r, pick } = s;
  if (field === 'plan') return planBrief(s);
  if (field === 'today') {
    const due = pick.kind === 'ending' ? dDay(pick.item.endsOn, r.today) : '';
    return brief([pick.label, due].filter(Boolean).join(' · '), pick.item.short, { say: pick.reason });
  }

  const list = r.inField(field), why = r.whyOf(field), todos = r.todosOf(field);
  if (todos.length) {
    const left = todos.findIndex((_, i) => !s.isDone(i)), done = todos.filter((_, i) => s.isDone(i)).length;
    return brief('지금 할 일', left < 0 ? '이번 단계 할 일을 모두 마쳤어요' : todos[left], { say: `${todos.length}개 중 ${done}개 했어요` });
  }
  if (field === 'culture') return brief(why, `볼 수 있는 행사 ${list.length}개`);
  if (field === 'senior') {
    const split = ['무료', '건강보험'].map((pay) => [pay, list.filter((x) => x.pay === pay)]).filter(([, items]) => items.length);
    const who = r.answers.has('parent') ? r.answers.parentName : '';
    if (split.length) return brief(who ? `${kinObject(who)} 위해 알아볼 지원` : '알아볼 지원', splitText(split), { split });
  }
  if (field === 'extra') {
    const names = [...new Set(list.map((x) => x.group))];
    if (names.length === 1) return brief(why, `${names[0]} ${countOf(list)}`);
    if (names.length > 2) return brief(why, `${names[0]} 등 ${names.length}가지 상황`);
    const split = names.map((name) => [name, list.filter((x) => x.group === name)]);
    return brief(why, splitText(split), { split });
  }
  const ok = list.filter((x) => x.verdict === 'ok'), month = ok.reduce((n, x) => n + x.month, 0), fund = ok.find((x) => x.fund);
  if (field === 'family' && month > 0) return brief('알아볼 수당', `월 최대 ${won(month)}`);
  if (field === 'job' && fund) return brief('알아볼 훈련비', fund.fund);
  return brief(why, ''); // 적을 핵심이 없으면 아이콘 칸만 둔다
}

// 타일 아래 줄의 건수. 나눠 적은 묶음이 전부가 아니면 나머지가 더 있다고 알린다.
export function countText(s, field) {
  const { r } = s;
  if (field === 'plan') return countOf(s.active);
  const list = r.inField(field), todos = r.todosOf(field);
  if (todos.length) return `할 일 ${todos.filter((_, i) => !s.isDone(i)).length}`;
  if (field === 'culture') return `${list.length}개`;
  const { split } = briefOf(s, field);
  return `${split.length && split.reduce((n, [, items]) => n + items.length, 0) < list.length ? '모두 ' : ''}${countOf(list)}`;
}

// 진행 중인 지원의 단계나 끝나는 날. 예: 신청 중, D-2
export function planState(s, x) {
  const p = s.planOf(x), day = dDay(dueOf(x, p), s.r.today);
  return p.stage !== 'picked' ? STAGE[p.stage] : day || nextText(x, p, s.r.today);
}
