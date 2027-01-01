// 화면을 바꾸고 다시 그리는 곳. 고른 답은 이 기기에만 저장한다(store.js).
// 채팅 화면에는 나이와 구만 넘기고, AI에는 이용자가 물어볼 때만 나이대, 구, 지원 목록을 보낸다.
import { askAi } from './ai.js';
import { compareScreen } from './compare.js';
import { loadCatalog } from './data.js';
import { demoDay, demoScreen, isDemo } from './demo.js';
import { homeScreen } from './home.js';
import { pickScreen, planItemScreen, planScreen } from './plan.js';
import { closedScreen, endingScreen, itemScreen, listScreen, mineScreen, priorityContent } from './results.js';
import { reviewScreen } from './review.js';
import { Answers } from './rules/answers.js';
import { Plan } from './rules/plan.js';
import { Result } from './rules/result.js';
import { aiRequest, reviewByAi, reviewByRules } from './rules/review.js';
import { FLOW, QUESTION_NAMES, SEGMENTS, STEPS, firstMissing } from './rules/steps.js';
import { dateOnly } from './rules/util.js';
import { contentOf } from './setup.js';
import * as store from './store.js';
import { h, icon, lines } from './ui/dom.js';
import { heading, logo } from './ui/parts.js';
import { makeSlider } from './ui/slide.js';
import { settle, toast } from './ui/toast.js';

const RESULT_SCREENS = {
  home: homeScreen, compare: compareScreen, list: listScreen, item: itemScreen, ending: endingScreen, closed: closedScreen, mine: mineScreen,
  review: reviewScreen, pick: pickScreen, plan: planScreen, planItem: planItemScreen,
};
const root = document.querySelector('#app');
const demo = isDemo(location.search); // 시연용 주소로 열었는지
const now = () => (demo ? demoDay() : new Date());
const first = { step: demo ? 'demo' : 'start' }; // 처음 화면
// 고른 답을 두는 곳. 시연용은 이 창에서만 기억해, 채팅에 다녀와도 이어진다. 브라우저가 막아 두었으면 null.
const storage = (() => {
  try {
    return demo ? sessionStorage : localStorage;
  } catch {
    return null;
  }
})();
const saved = store.read(storage);
let answers = saved?.answers ?? new Answers();
let todosDone = saved?.todos ?? new Set(); // 마친 이사 할 일. "이사 단계-번호"
let plan = saved?.plan ?? new Plan(); // 내 계획에 담은 지원
let catalog = null; // 지원 자료. 받는 동안은 null
let failed = false; // 자료를 받지 못했는지
let shownDay = null; // 마지막으로 그린 날
let review = newReview(); // AI 추천을 어디까지 했는지
const opened = new Set(); // 리스트와 지원 고르기에서 "더 보기"를 누른 분야
const homeView = { open: null }; // 타일 메인화면에서 펼친 타일

// 지금 보는 화면. step: 화면 이름, id: 지원 번호(비교 화면은 "a21 a24"처럼 둘), edit: 내 조건에서 고치러 온 화면이면 몇 번째로 연 것인지,
// fixing: 내 계획에서 더 고르러 온 것인지, onward: 추천 결과에서 이어서 고르러 온 것인지, field: 리스트에서 펼쳐 보여줄 분야,
// from: 메인화면에서 연 리스트인지
let here = first;

const still = matchMedia('(prefers-reduced-motion: reduce)');
const complete = () => firstMissing(answers) === null;
const missing = () => STEPS[here.step].missing(answers);
const buttonText = () => (here.edit ? '이렇게 바꾸기' : STEPS[here.step].button?.(answers) ?? '다음');
const save = () => store.write({ answers, todos: todosDone, plan }, storage);
const today = () => dateOnly(now());

function showQuestion(key) {
  root.querySelector(`[data-q="${key}"]`)?.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
}

// ── 화면 옮기기 ──

const places = new Map(); // 화면마다 보던 자리와 누르던 줄. 뒤로 왔을 때 그대로 보여준다.
const nameOf = ({ step, id }) => (id ? `${step} ${id}` : step);

function go(next) {
  const to = next.step === 'list' && here.step === 'home' ? { ...next, from: 'home' } : next;
  history.pushState(to, '');
  show(to);
}

// 메인화면과 리스트를 옆으로 넘긴다. 리스트에서 돌아올 때는 뒤로 가서, 여러 번 넘겨도 뒤로 가기가 길어지지 않는다.
const slider = makeSlider(root, {
  step: () => here.step,
  make(step, holder) {
    const page = screen({ step });
    holder.append(page);
    page.dispatchEvent(new Event('placed'));
    if (step === 'home') page.querySelector('.body').scrollTop = places.get('home')?.scroll ?? 0;
  },
  arrive(step) {
    if (step === 'home' && here.from === 'home') history.back();
    else go({ step });
  },
});

function show(next, { back = false } = {}) {
  places.set(nameOf(here), { scroll: root.querySelector('.body')?.scrollTop ?? 0, key: document.activeElement?.dataset?.key });
  // 뒤로 갔다가 답을 바꾸고 앞으로 오면 앞의 답이 비어 있을 수 있다. 그때는 비어 있는 화면을 먼저 보여준다.
  const gap = firstMissing(answers), at = FLOW.indexOf(next.step);
  // 내 조건에서 고치는 동안은 비어 있어도 된다. 모두 지운 뒤에 뒤로 온 것이면 처음부터 묻는다.
  const fixing = (next.edit || next.step === 'mine') && Object.keys(answers.pick).length > 0;
  const early = gap !== null && !fixing && next.step !== 'demo' && (at < 0 || at > FLOW.indexOf(gap));
  here = early ? { step: gap } : next;
  if (early) history.replaceState(here, '');
  if (here.field) opened.add(here.field);
  render();
  save();
  const place = back ? places.get(nameOf(here)) : null;
  root.querySelector('.body').scrollTop = place?.scroll ?? 0;
  // 타일에서 온 분야는 리스트 맨 위에 보이게 한다.
  const section = !back && here.field && root.querySelector(`section[data-field="${here.field}"] h2`);
  if (section) section.parentElement.scrollIntoView({ block: 'start' });
  const pressed = section || (place?.key && root.querySelector(`[data-key="${place.key}"]`));
  (pressed || root.querySelector('h1')).focus({ preventScroll: true });
}

function goNext(event) {
  event.preventDefault();
  const left = missing();
  if (left.length) {
    const names = [...new Set(left.map((key) => QUESTION_NAMES[key]))];
    root.querySelector('.error').textContent = `아직 안 고른 항목: ${names.join(', ')}`;
    showQuestion(left[0]);
    return;
  }
  const next = FLOW[FLOW.indexOf(here.step) + 1];
  if (here.edit) finishEdit();
  else if (next) go({ step: next });
  else openReview();
}

// 내 조건에서 하나를 바꿔 새로 물을 것이 생기면 그 화면까지 이어서 열고, 다 답하면 내 조건으로 돌아간다.
function finishEdit() {
  const gap = firstMissing(answers);
  if (gap) go({ step: gap, edit: here.edit + 1 });
  else history.go(-here.edit);
}

function finishMine() {
  const gap = firstMissing(answers);
  if (gap) go({ step: gap, edit: 1 });
  else history.back(); // 내 조건은 메인화면과 리스트에서만 연다
}

// 고른 것을 모두 지우고 새 답으로 시작한다.
function reset(next = new Answers()) {
  store.clear(storage);
  answers = next;
  todosDone = new Set();
  plan = new Plan();
  review = newReview();
  opened.clear();
  homeView.open = null;
  places.clear();
}

function forget() {
  reset();
  go(first);
}

// 시연: 예시 인물이면 바로 추천 순서로, 아니면 실제 앱과 같은 시작 화면으로
function choosePerson(make) {
  reset(make?.());
  go({ step: make ? 'priority' : 'start' });
}

// ── 답 바꾸기 ──

function refreshButton() {
  const button = root.querySelector('.big');
  button.textContent = buttonText();
  button.classList.toggle('waiting', missing().length > 0);
  root.querySelector('.error').textContent = '';
}

function touch(edit) {
  edit();
  review = newReview(); // 조건이 바뀌면 옛 추천은 쓰지 않는다
  save();
  refreshButton();
}

// 답을 바꾸고 내용을 다시 그린다. 누르던 칸과 보던 자리는 그대로 둔다.
function change(edit) {
  const before = new Set(missing()), { name, value } = document.activeElement ?? {};
  edit();
  review = newReview();
  save();
  root.querySelector('.content').replaceChildren(...content());
  refreshButton();
  if (name) {
    const same = [...root.querySelectorAll(`[name="${name}"]`)];
    (same.find((input) => input.tagName === 'SELECT' || input.value === value))?.focus({ preventScroll: true });
  }
  // 답을 골라 새로 열린 질문이 보이게
  const asked = missing().find((key) => !before.has(key));
  if (asked) showQuestion(asked);
}

const resultNow = () => new Result(answers, catalog, now(), { keep: plan.ids });
const content = () => (here.step === 'priority' ? priorityContent({ a: answers, r: resultNow(), change }) : contentOf(here.step, { a: answers, now: now(), change, touch }));

const todos = {
  get done() { return todosDone; },
  set(key, on) {
    if (on) todosDone.add(key);
    else todosDone.delete(key);
    save();
  },
};

// ── AI 추천 ──

// stage: ask(물어보기 전), wait(기다리는 중), done(결과). answer: 검사를 통과한 AI의 답, showAi: 그 답을 보여주는 중인지, failed: 답하지 못했는지
function newReview() {
  return { stage: 'ask', answer: null, showAi: false, failed: false };
}

function openReview() {
  review = newReview();
  go({ step: 'review' });
}

// 지금 보여줄 추천. AI의 답이 없으면 규칙이 고른 것.
const shownReview = (r) => (review.showAi && reviewByAi(r, review.answer)) || reviewByRules(r, plan.groups(r).received.map(([x]) => x.id));

// 같은 화면에서 다음 모습으로 바꾸고 맨 위부터 보여준다.
function turnReview(values) {
  Object.assign(review, values);
  if (here.step !== 'review') return;
  render();
  root.querySelector('h1').focus({ preventScroll: true });
}

async function askReview() {
  const mine = review, r = resultNow();
  turnReview({ stage: 'wait' });
  const answer = await askAi(aiRequest(r)), good = reviewByAi(r, answer) !== null;
  if (review !== mine) return; // 기다리는 동안 조건을 바꿨으면 옛 답은 버린다
  if (mine.stage === 'wait') turnReview({ stage: 'done', answer: good ? answer : null, showAi: good, failed: !good });
  else if (good) { // 기다리지 않고 보는 중이면 화면을 바꾸지 않고, 바꿔 볼 수 있게만 한다
    mine.answer = answer;
    if (here.step === 'review') redraw();
  }
}

const reviewActions = {
  ask: askReview,
  show: () => turnReview({ stage: 'done' }),
  swap: () => turnReview({ showAi: !review.showAi }),
  open: (id) => go({ step: 'item', id }),
  pick: () => go({ step: 'pick', onward: true }),
  home: () => go({ step: 'home' }),
};

// ── 내 계획 고치기 ──

// 고치고 다시 그린다. 알림(text)에는 잘못 눌렀을 때 되돌리는 버튼이 붙는다.
function changePlan(id, edit, text, canUndo = true) {
  const before = plan.snapshot(id);
  const apply = (work) => {
    work();
    save();
    redraw();
  };
  apply(edit);
  if (text) toast(text, canUndo && (() => apply(() => plan.restore(id, before))));
}

const act = {
  move: (x, stage, text) => changePlan(x.id, () => plan.move(x, stage, today(), catalog.version), text),
  drop: (id, text) => changePlan(id, () => plan.remove(id), text),
  edit: (id, values, text) => changePlan(id, () => plan.edit(id, values), text, false),
  // 지원 고르기에서 다시 누르면 뺀다. 이미 신청을 시작한 것은 그대로 둔다.
  unpick(x) {
    const started = plan.of(x.id).stage !== 'picked';
    changePlan(x.id, () => { if (!started) plan.remove(x.id); }, started && '신청을 시작한 지원은 내 계획에서 그만둘 수 있어요.', false);
  },
};

// 접어 둔 지원을 펼친다. first는 새로 보이는 첫 지원.
function openMore(field, first) {
  opened.add(field);
  redraw();
  root.querySelector(`[data-key="${first}"]`).focus({ preventScroll: true });
}

// ── 그리기 ──

function progress() {
  const at = SEGMENTS.findIndex((segment) => segment.steps.includes(here.step));
  const { name, steps } = SEGMENTS[at];
  const bars = SEGMENTS.map((_, i) => {
    const bar = h('i');
    bar.style.setProperty('--done', i < at ? 1 : i > at ? 0 : (steps.indexOf(here.step) + 1) / steps.length);
    return bar;
  });
  return h('header', { class: 'top' },
    !here.edit && h('div', { class: 'bars', 'aria-hidden': 'true' }, bars),
    h('div', { class: 'top-row' },
      h('button', { type: 'button', class: 'back', onclick: () => history.back() }, icon('back'), here.edit ? '내 조건' : '이전'),
      !here.edit && h('span', {}, `${name} ${at + 1} / ${SEGMENTS.length}`)));
}

function startScreen() {
  const { title, subtitle, button } = STEPS.start;
  return h('form', { class: 'page start', onsubmit: goNext },
    h('div', { class: 'body' },
      h('p', { class: 'brand' }, logo()),
      h('section', { class: 'hello' },
        h('div', {}, heading(title(answers)), h('p', {}, lines(subtitle))),
        h('img', { src: '/images/otter_hello.webp', alt: '', width: 493, height: 480 }))),
    h('footer', { class: 'bottom' }, h('button', { class: 'big' }, button())));
}

function questionScreen() {
  const { title, subtitle } = STEPS[here.step], waiting = missing().length > 0;
  return h('form', { class: 'page', novalidate: true, onsubmit: goNext },
    progress(),
    h('div', { class: 'body' },
      h('div', { class: 'title' }, heading(title(answers)), h('p', {}, subtitle)),
      h('div', { class: 'content' }, content())),
    h('footer', { class: 'bottom' }, h('p', { class: 'error', role: 'alert' }), h('button', { class: `big${waiting ? ' waiting' : ''}` }, buttonText())));
}

// 결과를 보여줄 수 없을 때: 자료를 받는 중이거나, 받지 못했거나, 결과를 만들지 못했을 때
function noticeScreen(title, button, onPress) {
  return h('div', { class: 'page' },
    h('div', { class: 'body' }, h('div', { class: 'title notice' }, heading(title))),
    button && h('footer', { class: 'bottom' }, h('button', { type: 'button', class: 'big', onclick: onPress }, button)));
}

function screen(at = here) {
  if (at.step === 'demo') return demoScreen(choosePerson);
  const make = RESULT_SCREENS[at.step];
  if (!make && at.step !== 'priority') return at.step === 'start' ? startScreen() : questionScreen();
  if (failed) return noticeScreen('지원 자료를\n불러오지 못했어요', '다시 불러오기', () => { load(); redraw(); });
  if (!catalog) return noticeScreen('지원을\n찾고 있어요');
  try {
    if (!make) return questionScreen();
    const r = complete() ? resultNow() : null;
    const context = { a: answers, r, demo, plan, act, go, todos, opened, openMore, forget, view: homeView, turn: slider.slideTo };
    if (at.step === 'review') return make({ ...context, on: reviewActions, review: { ...review, shown: shownReview(r), hasAi: review.answer !== null } });
    if (at.step === 'pick') return make({ ...context, first: shownReview(r).first.map(({ item }) => item), fixing: at.fixing, onward: at.onward });
    return make({ ...context, id: at.id, edit: (step) => go({ step, edit: 1 }), finish: finishMine, again: openReview });
  } catch (error) {
    console.error(error);
    return noticeScreen('결과를\n만들지 못했어요', '처음부터 다시 고르기', forget);
  }
}

function render() {
  const page = screen();
  slider.clear();
  root.replaceChildren(page);
  // 65세가 넘으면 결과 화면의 글자를 키운다.
  document.documentElement.classList.toggle('large', here.step in RESULT_SCREENS && answers.age >= 65);
  page.dispatchEvent(new Event('placed')); // 크기를 재어 그리는 화면(home)은 놓인 뒤에 그린다
  settle();
  shownDay = today().getTime();
}

// 보던 자리와 누르던 곳을 그대로 두고 다시 그린다. 누르던 것이 없어졌으면 제목으로 간다.
function redraw() {
  const { scrollTop } = root.querySelector('.body'), pressed = document.activeElement;
  const inside = root.contains(pressed), key = pressed?.dataset?.key;
  render();
  root.querySelector('.body').scrollTop = scrollTop;
  if (inside) ((key && root.querySelector(`[data-key="${key}"]`)) || root.querySelector('h1')).focus({ preventScroll: true });
}

async function load() {
  failed = false;
  try {
    catalog = await loadCatalog();
  } catch (error) {
    console.error(error);
    failed = true;
  }
  if (here.step in RESULT_SCREENS || here.step === 'priority') redraw();
}

addEventListener('popstate', ({ state }) => show(state?.step ? state : first, { back: true }));
// 열어 둔 채 날이 바뀌었으면 오늘 날짜로 다시 판정한다.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && here.step in RESULT_SCREENS && shownDay !== today().getTime()) redraw();
});

// 전에 다 골라 두었으면 보던 화면이나 메인화면부터, 아니면 처음 화면부터.
// 시연용 주소를 새로 열면 늘 예시 인물부터 고르고, 채팅에서 돌아왔을 때(#list)만 메인화면으로 간다.
if (saved && history.state?.step) here = history.state;
else if (saved && (!demo || location.hash === '#list')) here = { step: 'home' };
history.replaceState(here, '', location.pathname + location.search);
render();
load();
