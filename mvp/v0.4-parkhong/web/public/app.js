// 화면을 바꾸고 다시 그리는 곳. 고른 답은 이 기기에만 저장한다(store.js).
// 채팅 화면에는 나이와 구만 넘기고, AI에는 이용자가 물어볼 때만 나이대, 구, 지원 목록을 보낸다.
import { askAi } from './ai.js';
import { compareScreen } from './compare.js';
import { loadCatalog } from './data.js';
import { coursesScreen } from './courses.js';
import { detailContent } from './detail.js';
import { demoDay, demoScreen, isDemo } from './demo.js';
import { homeScreen } from './home.js';
import { letterCardsScreen } from './letter/cards.js';
import { letterResultScreen, letterScreen, newLetter } from './letter/screen.js';
import { stop as stopReading } from './letter/speak.js';
import { letterCenterScreen } from './letter/center.js';
import { stopTalking } from './letter/talk.js';
import { emailBox } from './letter/mail.js';
import { letterReplyScreen } from './letter/reply.js';
import { letterWriteScreen, newDraft, supportText } from './letter/write.js';
import { pickScreen, planItemScreen, planScreen } from './plan.js';
import { closedScreen, endingScreen, itemScreen, listScreen, mineScreen, priorityContent } from './results.js';
import { UNSAVED, resumeScreen } from './resume.js';
import { reviewScreen } from './review.js';
import { Answers } from './rules/answers.js';
import { Plan } from './rules/plan.js';
import { Result } from './rules/result.js';
import { aiRequest, reviewByAi, reviewByRules } from './rules/review.js';
import { detailNames } from './rules/detail.js';
import { FLOW, QUESTION_NAMES, SEGMENTS, STEPS, firstMissing } from './rules/steps.js';
import { dateOnly } from './rules/util.js';
import { phonesOf } from './rules/words.js';
import { sampleAnswers, sampleBar, sampleScreen } from './sample.js';
import { contentOf } from './setup.js';
import * as store from './store.js';
import { h, icon, lines } from './ui/dom.js';
import { heading, logo } from './ui/parts.js';
import { makeSlider } from './ui/slide.js';
import { settle, toast } from './ui/toast.js';

const RESULT_SCREENS = {
  home: homeScreen, compare: compareScreen, list: listScreen, item: itemScreen, ending: endingScreen, closed: closedScreen, mine: mineScreen, courses: coursesScreen,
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
const draft = demo ? null : store.readDraft(storage); // 지난번에 고르다 만 답. 시연용은 쓰지 않는다
let finished = saved !== null && !draft; // 결과까지 본 답인지. 그 뒤로는 고르던 자리를 따로 저장하지 않는다
let answers = draft?.answers ?? saved?.answers ?? new Answers();
let todosDone = saved?.todos ?? new Set(); // 마친 이사 할 일. "이사 단계-번호"
let plan = saved?.plan ?? new Plan(); // 내 계획에 담은 지원
let catalog = null; // 지원 자료. 받는 동안은 null
let failed = false; // 자료를 받지 못했는지
let shownDay = null; // 마지막으로 그린 날
let letter = newLetter(); // 공문 풀이. 사진과 결과는 저장하지 않는다
let review = newReview(); // AI 추천을 어디까지 했는지
const opened = new Set(); // 리스트와 지원 고르기에서 "더 보기"를 누른 분야
const openedDetails = new Set(); // 선택 사항에서 펼친 묶음과 생년월일 칸
const homeView = { open: null }; // 타일 메인화면에서 펼친 타일

// 지금 보는 화면. step: 화면 이름, id: 지원 번호(비교 화면은 "a21 a24"처럼 둘), edit: 내 조건에서 고치러 온 화면이면 몇 번째로 연 것인지,
// fixing: 내 계획에서 더 고르러 온 것인지, onward: 추천 결과에서 이어서 고르러 온 것인지, field: 리스트에서 펼쳐 보여줄 분야,
// from: 메인화면에서 연 리스트인지
let here = first;

const still = matchMedia('(prefers-reduced-motion: reduce)');
const complete = () => firstMissing(answers) === null;
const missing = () => STEPS[here.step].missing(answers);
const buttonText = () => (here.edit ? '이렇게 바꾸기' : STEPS[here.step].button?.(answers) ?? '다음');
const LETTER = ['letter', 'letterResult', 'letterCards', 'letterCenter', 'letterWrite', 'letterReply'];
const email = { get: () => store.readEmail(storage), set: (value) => store.writeEmail(value, storage) }; // 답 받을 이메일(선택)
const NEED_LETTER = ({ step, id }) => ['letterResult', 'letterCards'].includes(step) || (step === 'letterWrite' && !id); // 풀이 결과가 있어야 그리는 화면 // 조건을 고르지 않아도 여는 공문 풀이 화면
const NEED_DATA = ['detail', 'priority']; // 지원 자료가 있어야 그리는 고르기 화면
// 가상 인물로 채운 예시는 저장하지 않아, 전에 저장한 내 답이 그대로 남는다.
function save() {
  if (answers.sample) return;
  store.write({ answers, todos: todosDone, plan }, storage);
  if (demo) return;
  if (here.step in RESULT_SCREENS) {
    finished = true;
    store.clearDraft(storage);
  } else if (!finished && !here.edit && here.step !== 'start' && FLOW.includes(here.step)) store.writeDraft({ answers, step: here.step, now: now() }, storage);
}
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
  const early = gap !== null && !fixing && !['demo', 'sample', 'resume', ...LETTER].includes(next.step) && (at < 0 || at > FLOW.indexOf(gap));
  here = early ? { step: gap } : NEED_LETTER(next) && !letter.result ? { step: 'letter' } : next;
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
  let next = FLOW[FLOW.indexOf(here.step) + 1];
  if (here.step === 'start' && answers.sample) restart(new Answers()); // 예시를 보다가 직접 입력하러 온 것
  // 예시 인물은 채워 둔 화면을 건너뛰고 남은 것만 묻는다.
  if (answers.sample && next && FLOW.indexOf(next) < FLOW.indexOf('detail')) next = firstMissing(answers) ?? 'detail';
  if (here.edit) finishEdit();
  else if (here.step === 'detail' && !detailNames(answers).length) openReview(); // 건너뛰면 추천 순서도 묻지 않는다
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
function reset(next) {
  store.clear(storage);
  restart(next);
}

// 저장한 것은 두고 이 창의 답만 바꾼다.
function restart(next = new Answers()) {
  answers = next;
  finished = false;
  todosDone = new Set();
  plan = new Plan();
  review = newReview();
  opened.clear();
  openedDetails.clear();
  homeView.open = null;
  places.clear();
}

function forget() {
  if (answers.sample) restart(); // 예시를 지울 때 전에 저장한 내 답은 지우지 않는다
  else reset();
  go(first);
}

// 고르다 만 화면부터 이어서 묻는다. "이전"을 누르면 앞 질문으로 가도록 지나온 화면을 차례로 넣어 둔다.
function resume() {
  history.replaceState({ step: 'start' }, '');
  for (const step of FLOW.slice(1, FLOW.indexOf(draft.step))) history.pushState({ step }, '');
  go({ step: draft.step });
}

// 시연: 예시 인물이면 바로 추천 순서로, 아니면 실제 앱과 같은 시작 화면으로
function choosePerson(make) {
  reset(make?.());
  go({ step: make ? 'priority' : 'start' });
}

// 고용24에서 불러오는 예시: 가상 인물의 답을 채우고, 비어 있는 것부터 묻는다.
function fillSample() {
  restart(sampleAnswers(now()));
  go({ step: firstMissing(answers) });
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
function content() {
  if (here.step === 'priority') return priorityContent({ a: answers, r: resultNow(), change });
  if (here.step === 'detail') return detailContent({ mail: answers.sample ? null : emailBox({ email, reply: email.get() && (() => go({ step: 'letterReply' })) }), a: answers, result: resultNow, catalog, now: now(), change, touch, opened: openedDetails, redraw });
  return contentOf(here.step, { a: answers, now: now(), change, touch, opened: openedDetails });
}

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
  // 지원 상세에서 주민센터 찾기를 연다. 부모님을 위한 지원이면 부모님이 사는 구로 맞춘다.
  center(gu) {
    if (gu && letter.place.gu !== gu) letter.place = { gu, dong: '' };
    go({ step: 'letterCenter' });
  },
  // 지원 상세의 확인할 것에 바로 답한다. 답에 따라 판정이 달라지므로 무엇이 되었는지 알리고, 되돌릴 수 있게 한다.
  answer(id, edit, text) {
    const before = answers;
    const apply = (next) => {
      answers = next;
      review = newReview(); // 조건이 바뀌면 옛 추천은 쓰지 않는다
      save();
      redraw();
    };
    const next = answers.copy();
    edit(next);
    apply(next);
    const x = resultNow().find(id), left = x?.ask.length;
    const said = !x ? '이 답으로는 볼 수 없는 지원이에요.' : x.hard ? '이 답으로는 어려워 보여요.' : left ? `답을 반영했어요. 확인할 것이 ${left}가지 남았어요.` : '답을 반영했어요. 조건이 맞아 보여요.';
    toast(text ?? said, () => apply(before));
  },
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

// ── 공문 풀이 ──

function letterPage(at) {
  const on = {
    redraw,
    here: () => here.step === at.step,
    open: () => go({ step: 'letterResult' }),
    cards: () => go({ step: 'letterCards' }),
    center: () => go({ step: 'letterCenter' }),
    write: () => go({ step: 'letterWrite' }),
    reply: () => go({ step: 'letterReply' }),
    photo: () => go({ step: 'letter' }),
    item: (id) => go({ step: 'item', id }),
    again: () => { letter = { ...newLetter(), lang: letter.lang }; history.back(); },
  };
  if (at.step === 'letter') return letterScreen({ letter, on });
  if (at.step === 'letterCenter') return letterCenterScreen({ lang: letter.lang, place: letter.place, gu: answers.gu, redraw });
  if (at.step === 'letterWrite') {
    // 지원 상세에서 열면 그 지원을, 아니면 공문을 보고 쓴다.
    const x = at.id ? catalog && complete() && resultNow().find(at.id) : letter.result;
    if (!x) return noticeScreen(catalog || failed ? '지금은 쓸 수 없어요' : '지원을\n찾고 있어요', '뒤로', () => history.back());
    const source = at.id ? { title: x.name, text: supportText(x), phones: phonesOf(x).map((p) => ({ who: p.gu, number: p.number })) } : { title: x.title || '공문', text: x.text, phones: x.phones };
    return letterWriteScreen({ lang: at.id ? 'ko' : letter.lang, source, draft: letter.drafts[at.id ?? ''] ??= newDraft(), email, on });
  }
  if (at.step === 'letterReply') return letterReplyScreen({ letter, on });
  if (at.step === 'letterCards') return letterCardsScreen({ letter });
  return letterResultScreen({ letter, on, now: now(), supports: catalog && complete() ? resultNow().supports : [] });
}

// ── 그리기 ──

function progress() {
  const at = SEGMENTS.findIndex((segment) => segment.steps.includes(here.step));
  const { name, steps, optional } = SEGMENTS[at], needed = SEGMENTS.filter((segment) => !segment.optional).length;
  const bars = SEGMENTS.map((_, i) => {
    const bar = h('i');
    bar.style.setProperty('--done', i < at ? 1 : i > at ? 0 : (steps.indexOf(here.step) + 1) / steps.length);
    return bar;
  });
  return h('header', { class: 'top' },
    !here.edit && h('div', { class: 'bars', 'aria-hidden': 'true' }, bars),
    h('div', { class: 'top-row' },
      h('button', { type: 'button', class: 'back', onclick: () => history.back() }, icon('back'), here.edit ? here.back ?? '내 조건' : '이전'),
      !here.edit && h('span', {}, optional ? name : `필수 조건 ${at + 1} / ${needed} · ${name}`)));
}

function startScreen() {
  const { title, subtitle, button } = STEPS.start;
  return h('form', { class: 'page start', onsubmit: goNext },
    h('div', { class: 'body' },
      h('p', { class: 'brand' }, logo()),
      h('section', { class: 'hello' },
        h('div', {}, heading(title(answers)), h('p', {}, lines(subtitle))),
        h('img', { src: '/images/otter_hello.webp', alt: '', width: 493, height: 480 }))),
    h('footer', { class: 'bottom' }, h('button', { class: 'big' }, button()),
      h('button', { type: 'button', class: 'second', onclick: () => go({ step: 'sample' }) }, '고용24에서 불러오기', h('small', {}, ' 예시 화면')),
      h('button', { type: 'button', class: 'second', 'data-key': 'letter', onclick: () => go({ step: 'letter' }) }, '공문 사진 쉽게 풀기', h('small', {}, ' 中文 · Tiếng Việt'))));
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
  const page = makeScreen(at);
  if (answers.sample && !['start', 'sample', 'demo', ...LETTER].includes(at.step)) page.prepend(sampleBar());
  return page;
}

function makeScreen(at) {
  if (at.step === 'sample') return sampleScreen({ today: now(), fill: fillSample, direct: () => { if (answers.sample) restart(); go({ step: 'me' }); } });
  if (at.step === 'resume') return resumeScreen({ draft, onward: resume, restart: () => { reset(); history.replaceState(first, ''); show(first); } });
  if (at.step === 'demo') return demoScreen(choosePerson);
  if (LETTER.includes(at.step)) return letterPage(at);
  const make = RESULT_SCREENS[at.step];
  if (!make && !NEED_DATA.includes(at.step)) return at.step === 'start' ? startScreen() : questionScreen();
  if (failed) return noticeScreen('지원 자료를\n불러오지 못했어요', '다시 불러오기', () => { load(); redraw(); });
  if (!catalog) return noticeScreen('지원을\n찾고 있어요');
  try {
    if (!make) return questionScreen();
    const r = complete() ? resultNow() : null;
    const context = { a: answers, r, demo, plan, act, go, todos, opened, openMore, forget, view: homeView, turn: slider.slideTo };
    if (at.step === 'review') return make({ ...context, on: reviewActions, review: { ...review, shown: shownReview(r), hasAi: review.answer !== null } });
    if (at.step === 'pick') return make({ ...context, first: shownReview(r).first.map(({ item }) => item), fixing: at.fixing, onward: at.onward });
    return make({ ...context, id: at.id, edit: (step, back) => go({ step, edit: 1, back }), finish: finishMine, again: openReview });
  } catch (error) {
    console.error(error);
    return noticeScreen('결과를\n만들지 못했어요', '처음부터 다시 고르기', forget);
  }
}

function render() {
  stopReading();
  stopTalking();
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
  if (here.step in RESULT_SCREENS || NEED_DATA.includes(here.step)) redraw();
}

addEventListener('popstate', ({ state }) => show(state?.step ? state : first, { back: true }));
// 열어 둔 채 날이 바뀌었으면 오늘 날짜로 다시 판정한다.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && here.step in RESULT_SCREENS && shownDay !== today().getTime()) redraw();
});

// 전에 다 골라 두었으면 보던 화면이나 메인화면부터, 아니면 처음 화면부터.
// 시연용 주소를 새로 열면 늘 예시 인물부터 고르고, 채팅에서 돌아왔을 때(#list)만 메인화면으로 간다.
// 고르다 말았으면 이어서 할지 묻는다. 같은 창이 다시 열린 것이면(다른 앱에 다녀온 사이 닫힌 창) 묻지 않고 그 화면을 보여준다.
const sameWindow = draft && FLOW.includes(history.state?.step) && history.state.step !== 'start';
if (draft) here = { step: sameWindow ? draft.step : 'resume' };
else if (saved && history.state?.step) here = history.state;
else if (saved && (!demo || location.hash === '#list')) here = { step: 'home' };
if (NEED_LETTER(here)) here = { step: 'letter' }; // 새로 열면 결과가 남아 있지 않다
history.replaceState(here, '', location.pathname + location.search);
render();
load();
if (sameWindow && draft.unsaved) toast(UNSAVED);
