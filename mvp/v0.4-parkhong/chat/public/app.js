const log = document.querySelector('#log');
const intro = document.querySelector('#intro');
const known = document.querySelector('#known');
const form = document.querySelector('#form');
const input = document.querySelector('#message');
const send = document.querySelector('#send');
const reset = document.querySelector('#reset');

// 대화는 저장하지 않는다. 새로고침하면 사라진다.
let state = null;
let knownAge = null;
const PLACEHOLDER = input.placeholder;
const guide = document.querySelector('.guide');
const GUIDE = guide.textContent;
const DISTRICTS = ['동구', '서구', '남구', '북구', '광산구'];
const demo = new URLSearchParams(location.search).has('demo'); // 앱의 시연용 주소에서 왔는지

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function picture(name) {
  const image = make('img');
  image.src = `images/${name}.png`;
  image.alt = '';
  return image;
}

// 광클이 하는 말. 수달 얼굴 옆에 말풍선으로 보여준다.
function say(className, text) {
  const row = make('div', `say ${className}`);
  row.append(picture('otter-face'), make('p', '', text));
  return row;
}

function foundCard(count, text) {
  const card = make('section', 'found');
  card.append(make('strong', '', `${count}개를 찾았어요.`), make('p', '', text), picture('otter-search'));
  return card;
}

function pairs(list, entries) {
  for (const { label, value, check } of entries) {
    const row = make('div', value.length > 26 ? 'wide' : ''); // 긴 안내는 한 줄을 다 쓴다. "2026-04-27 ~ 2026-12-31"은 짧은 것
    const cell = make('dd');
    cell.append(make('span', check ? 'check' : '', value));
    row.append(make('dt', '', label), cell);
    list.append(row);
  }
  return list;
}

function policyItem({ title, onlyFor, status, fields, benefit, asks = [], notes = [], links }) {
  const item = make('li', 'policy');
  item.append(make('h2', '', title));
  // 모두 광주 정책이라 구 이름만 적는다. 예: 광주 북구 → 북구
  if (onlyFor) item.append(make('p', 'only', onlyFor.replaceAll('광주 ', '')));
  if (status) item.append(make('p', 'only check', status)); // 예정, 접수 중인지 확인 필요
  item.append(pairs(make('dl', 'fields'), fields));
  if (benefit) item.append(make('p', 'benefit short', benefit));
  if (asks.length) {
    const list = make('ul');
    list.append(...asks.map((text) => make('li', '', text)));
    const box = make('div', 'asks');
    box.append(make('h3', '', '확인할 것'), list);
    item.append(box);
  }
  for (const note of notes) item.append(make('p', 'note', note));
  const row = make('p', 'links');
  for (const { label, url } of links) {
    if (!/^https?:\/\//.test(url)) continue;
    const link = make('a', '', label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
  }
  item.append(row);
  return item;
}

// 지원 내용이 세 줄을 넘을 때만 펼치기 버튼을 단다.
function addToggles(items) {
  for (const item of items) {
    const benefit = item.querySelector('.benefit');
    if (!benefit || benefit.scrollHeight <= benefit.clientHeight + 1) continue;
    const button = make('button', 'plain', '지원 내용 모두 보기');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
      const short = benefit.classList.toggle('short');
      button.textContent = short ? '지원 내용 모두 보기' : '지원 내용 접기';
      button.setAttribute('aria-expanded', String(!short));
    });
    benefit.after(button);
  }
}

function showPolicies(items, more) {
  const sheet = make('ol', 'policies');
  const first = items.map(policyItem);
  sheet.append(...first);
  log.append(sheet);
  addToggles(first);
  if (!more.length) return;
  const button = make('button', 'more', `${more.length}개 더 보기`);
  button.type = 'button';
  button.addEventListener('click', () => {
    const rest = more.map(policyItem);
    sheet.append(...rest);
    button.remove();
    addToggles(rest);
    rest[0].querySelector('a')?.focus({ preventScroll: true });
  });
  sheet.after(button);
}

function showKnown() {
  const { district, tags } = state ?? {};
  const entries = [
    district && { label: '지역', value: `광주 ${district}` },
    knownAge && { label: '나이', value: knownAge },
    tags?.length && { label: '찾는 지원', value: tags.join(', ') },
  ].filter(Boolean);
  known.replaceChildren();
  pairs(known, entries);
  known.hidden = !entries.length;
}

// 앱에서 나이를 받았으면(known) 첫 화면에서 나이를 묻지 않는다.
// 나이가 든 예시 질문도 숨긴다. 누르면 앱에서 고른 나이가 바뀐다.
function skipAge(known) {
  guide.textContent = known ? '무엇이 필요한지 적어 주세요.' : GUIDE;
  for (const button of document.querySelectorAll('#examples button')) {
    if (/\d+(살|년생)/.test(button.textContent)) button.parentElement.hidden = known;
  }
}

// 앱에서 고른 나이와 구를 주소의 # 뒤에서 받는다. 예: #age=27&gu=북구
// # 뒤의 값은 서버로 가지 않는다. 읽은 뒤에는 주소창에서도 지운다.
function receiveFromApp() {
  const given = new URLSearchParams(location.hash.slice(1));
  if (!given.has('age') && !given.has('gu')) return;
  history.replaceState(null, '', location.pathname + location.search);
  const number = /^\d{1,3}$/.test(given.get('age')) ? Number(given.get('age')) : 0;
  const age = number > 0 && number < 120 ? number : null;
  const district = DISTRICTS.includes(given.get('gu')) ? given.get('gu') : null;
  if (age === null && district === null) return;
  state = { district, age };
  knownAge = age === null ? null : `${age}세`;
  skipAge(age !== null);
  reset.hidden = false;
  showKnown();
}

async function submit(message) {
  intro.hidden = true;
  reset.hidden = false;
  send.disabled = true;
  const mine = make('p', 'mine', message);
  const waiting = say('', '찾고 있어요…');
  log.append(mine, waiting);
  mine.scrollIntoView({ block: 'start' });
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, state, demo }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    state = data.state;
    knownAge = data.knownAge;
    waiting.replaceWith(data.items.length ? foundCard(data.items.length + data.more.length, data.text) : say('', data.text));
    if (data.items.length) showPolicies(data.items, data.more);
    if (data.followUp) log.append(say('follow', data.followUp));
    // 목록이 길어 질문이 화면 밖에 있어도 보이도록 입력창에도 적는다.
    input.placeholder = data.followUp ? '나이를 알려주세요. 예: 27살' : PLACEHOLDER;
    showKnown();
    mine.scrollIntoView({ block: 'start' });
  } catch (error) {
    const reason = error instanceof TypeError ? '서버에 연결할 수 없어요. 서버가 켜져 있는지 확인해 주세요.' : error.message;
    waiting.replaceWith(say('failed', reason));
    // 다시 보내기 쉽게 질문을 돌려놓는다.
    if (!input.value) input.value = message;
  } finally {
    send.disabled = false;
    input.focus({ preventScroll: true });
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message || send.disabled) return;
  input.value = '';
  submit(message);
});

document.querySelector('#examples').addEventListener('click', ({ target }) => {
  if (target.matches('button') && !send.disabled) submit(target.textContent);
});

reset.addEventListener('click', () => {
  if (send.disabled) return;
  state = null;
  knownAge = null;
  input.placeholder = PLACEHOLDER;
  log.replaceChildren(intro);
  intro.hidden = false;
  reset.hidden = true;
  skipAge(false);
  showKnown();
  input.focus();
});

// 앱과 같은 주소의 /chat/에서 열렸을 때만 돌아갈 앱이 있다. 자리가 좁아 제목 대신 보여준다.
if (/^\/chat(\/|$)/.test(location.pathname)) {
  const back = document.querySelector('#back');
  back.hidden = false;
  if (demo) back.href = '/?demo#list'; // 시연용으로 열었으면 시연용으로
  document.querySelector('#title').className = 'hidden';
}
receiveFromApp();
