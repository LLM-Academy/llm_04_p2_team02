// 공문 풀이 화면 둘: 사진을 고르고 가리는 화면, 쉬운 말로 풀어 보여주는 화면.
// 사진과 결과는 이 창의 기억에만 있고, 저장하지 않는다. 고른 언어도 저장하지 않는다.
import { dateOnly, parseDay } from '../rules/util.js';
import { h, icon } from '../ui/dom.js';
import { letterPlaces } from '../rules/places.js';
import { placeBox } from '../ui/map.js';
import { frame, glyph, listOf, pickFrame, rowButton } from '../ui/parts.js';
import { toast } from '../ui/toast.js';
import { errorText, post, quoted, say, textOf, speakOf, translated } from './api.js';
import { askBox } from './ask.js';
import { CARDS } from './cards.js';
import { UI, guessLang } from './langs.js';
import { loadPhoto, photoBox, photoButton, toSend } from './photo.js';
import { shareDialog } from './share.js';
import { alarmsFor, calendarFile, leftText, linesOf, longDate, nextDeadline, related } from './sheet.js';
import { speak, stop, voiceFor, voicesReady } from './speak.js';

const MOST_PHOTOS = 3;
const DANURI = '1577-1366'; // 성평등가족부 다누리콜센터. 2027-01-01 확인 https://www.mogef.go.kr/cc/dcc/cc_dcc_f001.do

export const newLetter = () => ({ lang: guessLang(), photos: [], hidden: false, stage: 'pick', error: null, result: null, made: {}, translating: false, slow: false, asking: null, asked: [], drafts: {}, reply: false, replyDraft: '', place: { gu: null, dong: '' } });

function langSelect(letter, onChange) {
  const select = h('select', { name: 'lang', onchange: (event) => onChange(event.target.value) },
    Object.entries(UI).map(([code, { name }]) => h('option', { value: code, lang: code, selected: code === letter.lang }, name)));
  return h('label', { class: 'lang' }, icon('globe'), h('span', {}, '언어', h('small', {}, ' Language')), h('span', { class: 'number on' }, select, icon('down')));
}

// ── 사진 고르기와 가리기 ──

// on: redraw 다시 그리기, open 결과 화면으로 가기, here 아직 이 화면인지
export function letterScreen({ letter, on }) {
  speakOf(false);
  const { lang } = letter, set = (values) => { Object.assign(letter, values); on.redraw(); };

  if (letter.stage === 'wait') {
    return pickFrame({ title: `${UI[lang].reading}…`, subtitle: lang === 'ko' ? '보통 5초쯤 걸려요. 붐비면 1분까지 걸릴 수 있어요.' : UI.ko.reading, back: '',
      bottom: h('button', { type: 'button', class: 'plain', onclick: () => { letter.asking?.abort(); set({ stage: 'pick' }); } }, '그만두기') },
    h('div', { class: 'spinner', role: 'status', 'aria-label': '읽는 중' }));
  }

  async function add(files) {
    const room = MOST_PHOTOS - letter.photos.length;
    let error = files.length > room ? `사진은 ${MOST_PHOTOS}장까지 넣을 수 있어요.` : null;
    for (const file of files.slice(0, room)) {
      try {
        letter.photos.push(await loadPhoto(file));
      } catch {
        error = '이 사진은 열 수 없어요. 사진 앱에서 화면을 캡처해서 넣어 보세요.';
      }
    }
    set({ error, hidden: false });
  }
  const sample = async () => add([await (await fetch('/letter/sample.jpg')).blob()]);

  async function send() {
    if (letter.photos.some((photo) => photo.looking === 'wait')) { root.querySelector('.error').textContent = '개인정보를 찾는 중이에요. 잠시만 기다려 주세요.'; return; }
    if (!letter.hidden) { root.querySelector('.error').textContent = `먼저 "${UI.ko.done}"에 표시해 주세요.`; root.querySelector('.hide-check').scrollIntoView({ block: 'center' }); return; }
    const asking = new AbortController();
    set({ stage: 'wait', error: null, asking });
    try {
      const images = await Promise.all(letter.photos.map(toSend)), result = await post({ images }, asking.signal);
      if (letter.asking !== asking || asking.signal.aborted) return;
      if (result.kind !== 'letter') { set({ stage: 'pick', error: result.kind === 'other' ? 'other' : 'blurry' }); return; }
      Object.assign(letter, { stage: 'pick', result: { ...result, blurry: letter.photos.some((photo) => photo.blurry) }, made: {}, asked: [], drafts: {}, reply: false });
      if (on.here()) on.open();
    } catch (error) {
      if (asking.signal.aborted) return;
      console.error('공문 풀이:', error.message);
      set({ stage: 'pick', error: errorText(lang, error) });
    }
  }

  const has = letter.photos.length > 0, known = letter.error && UI.ko[letter.error];
  const check = h('label', { class: 'card hide-check' }, h('span', { class: 'card-head' },
    h('input', { type: 'checkbox', checked: letter.hidden, onclick: (event) => { letter.hidden = event.target.checked; root.querySelector('.big').classList.toggle('waiting', !letter.hidden); root.querySelector('.error').textContent = ''; } }),
    h('span', { class: 'mark' }, icon('check')), h('span', { class: 'card-text' }, h('b', {}, say(lang, 'done')), h('small', {}, '가릴 것이 없을 때도 표시해 주세요.'))));
  const root = pickFrame({
    title: UI[lang].what, subtitle: lang === 'ko' ? '할 일, 마감일, 준비물을 정리하고 소리로 읽어 드려요.' : UI.ko.what, back: '뒤로',
    bottom: [h('p', { class: 'error', role: 'alert' }, known ? say(lang, letter.error) : letter.error),
      has && h('button', { type: 'button', class: `big${letter.hidden ? '' : ' waiting'}`, 'data-key': 'send', onclick: send }, say(lang, 'go'))],
  },
  langSelect(letter, (value) => set({ lang: value })),
  has && h('section', { class: 'box hide-how' }, h('h2', {}, say(lang, 'hide')), h('p', {}, say(lang, 'hideHow'))),
  letter.photos.map((photo, i) => photoBox(photo, {
    at: i + 1, lang, blurText: say(lang, 'blurry'),
    remove: () => { letter.photos.splice(i, 1); set({ hidden: false, error: null }); },
    // 더 가리거나 되돌렸으면 다시 확인받는다.
    changed: () => { if (letter.hidden) { letter.hidden = false; check.querySelector('input').checked = false; root.querySelector('.big').classList.add('waiting'); } },
  })),
  letter.photos.length < MOST_PHOTOS && h('div', { class: `photo-buttons${has ? ' small' : ''}` },
    photoButton('camera', has ? '다음 장 찍기' : say(lang, 'take'), { camera: true, onpick: add }),
    photoButton('frame', has ? '더 고르기' : say(lang, 'pick'), { onpick: add })),
  !has && h('button', { type: 'button', class: 'plain', 'data-key': 'sample', onclick: sample }, '연습용 공문으로 해 보기'),
  !has && h('button', { type: 'button', class: 'plain', 'data-key': 'center', onclick: on.center }, say(lang, 'center')),
  !has && h('button', { type: 'button', class: 'plain', 'data-key': 'reply', onclick: on.reply }, say(lang, 'reply')),
  has && check,
  h('p', { class: 'note' }, say(lang, 'sent')));
  return root;
}

// ── 쉬운 말 풀이 ──

export function letterResultScreen({ letter, on, supports, now }) {
  const { lang, result: x } = letter, today = dateOnly(now), ready = lang === 'ko' || letter.made[lang];
  const made = (ko) => (lang === 'ko' ? null : letter.made[lang]?.[ko] ?? null);
  speakOf(letter.reply);
  const parts = []; // 소리로 읽을 줄들
  // 번역이 있으면 번역을 크게 쓰고 한국어를 아래에 붙인다. 번역이 없거나 검사를 통과하지 못하면 한국어만 쓴다.
  const text = (ko) => {
    if (!made(ko)) return ko;
    return [h('span', { lang }, made(ko)), !made(ko).includes(ko) && h('small', { class: 'ko', lang: 'ko' }, ko)];
  };
  const aloud = (element, ko, spoken = made(ko)) => {
    parts.push({ text: spoken ?? ko, tag: spoken ? UI[lang].speech : 'ko-KR', on: (reading) => {
      element.classList.toggle('reading', reading);
      if (reading) element.scrollIntoView({ block: 'nearest' });
    } });
    return element;
  };
  const head = (key) => h('h2', {}, say(lang, key));
  const label = (key) => { parts.push({ text: UI[lang][key], tag: UI[lang].speech }); };
  // 제목을 먼저 읽고 그 아래 줄들을 읽도록, 읽을 줄에 제목부터 넣는다.
  const box = (key, items, draw, look = 'dots', tint = '') => {
    if (!items.length) return null;
    label(key);
    return h('section', { class: `box${tint}` }, head(key), h('ul', { class: look }, items.map((item) => h('li', {}, draw(item)))));
  };
  const line = (ko, ...more) => aloud(h('div', {}, text(ko), more), ko);

  const named = (ko) => aloud(h('b', {}, text(ko)), ko);

  // 번역은 화면을 열 때와 언어를 바꿀 때 한 번 받는다.
  async function fill() {
    if (ready || letter.translating) return;
    letter.translating = true;
    const got = await translated(lang, linesOf(x));
    if (!Object.keys(got).length) toast('번역하지 못해 한국어로 보여드려요.');
    letter.made[lang] = got;
    letter.translating = false;
    if (letter.result === x && on.here()) on.redraw();
  }

  const title = x.title || (letter.reply ? '받은 답변' : '공문'), main = nextDeadline(x, today), others = x.dates.filter((d) => d !== main);
  const head1 = aloud(h('span', {}, text(title)), title);
  label(x.must);
  const must = h('span', { class: `chip must-${x.must}` }, say(lang, x.must));
  const summary = box('sum', x.summary, (s) => line(s));
  const deadline = main && h('section', { class: 'box fact until' }, head('until'),
    h('div', { class: 'until-row' }, aloud(h('b', { lang }, longDate(main.date, lang)), longDate(main.date, 'ko'), `${UI[lang].until}: ${longDate(main.date, lang)}`), h('span', { class: 'chip' }, leftText(main.date, today))),
    lang !== 'ko' && h('small', { class: 'ko', lang: 'ko' }, longDate(main.date, 'ko')),
    h('p', { class: 'quote' }, quoted(), main.quote),
    parseDay(main.date) >= today && calendarBox(main));
  // 알림을 고르고 달력에 넣는다. 처음에는 3일 전과 하루 전이 골라져 있다.
  function calendarBox(d) {
    const can = alarmsFor(d.date, now), picks = can.map((days) => h('input', { type: 'checkbox', value: String(days), checked: days > 0 || can.length === 1 }));
    return h('details', { class: 'calendar' }, h('summary', {}, icon('bell'), h('span', {}, say(lang, 'save'))),
      picks.length > 0 && h('fieldset', {}, h('legend', {}, say(lang, 'alarm')), picks.map((input, i) => h('label', { class: 'slow' }, input, h('span', { class: 'mark' }, icon('check')), h('span', {}, say(lang, `d${can[i]}`))))),
      h('button', { type: 'button', class: 'second', onclick: () => save(d, picks.filter((p) => p.checked).map((p) => Number(p.value))) }, say(lang, 'save')),
      h('p', { class: 'note-in' }, say(lang, 'alarmNote')));
  }
  const save = (d, before) => {
    const url = URL.createObjectURL(new Blob([calendarFile(title, d, { before })], { type: 'text/calendar' }));
    h('a', { href: url, download: '마감일.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const near = related(x, supports ?? []);

  const body = [
    summary, deadline,
    box('dates', others, (d) => h('div', {}, d.what && named(d.what), line(d.quote))),
    box('todo', x.todo, (t) => line(t.text), 'steps'),
    box('bring', x.bring, (b) => line(b.name, b.easy && h('p', { class: 'easy' }, text(b.easy)))),
    box('who', x.who, (w) => line(w.text)),
    box('money', x.money, (m) => h('div', {}, m.what && named(m.what), line(m.quote))),
    box('miss', x.miss, (m) => line(m.text), 'dots', ' warn'),
  ];
  const unsure = [x.blurry && say(lang, 'blurry'), x.unread.length > 0 && ['사진에서 읽지 못한 곳: ', x.unread.map((u, i) => [i > 0 && ', ', text(u)])], x.dropped > 0 && `종이의 글과 맞지 않아 뺀 내용이 ${x.dropped}가지 있어요.`].filter(Boolean);

  const share = shareDialog({ letter, today });
  const tool = (key, look, name, onPress) => rowButton({ key, onPress }, glyph(look), h('span', { class: 'row-text' }, h('b', { lang }, name(lang, key)), lang !== 'ko' && h('small', { class: 'ko', lang: 'ko' }, name('ko', key))), icon('next'));

  let reading = null;
  const listen = h('button', { type: 'button', class: 'big listen', 'data-key': 'listen', disabled: !ready }, icon('sound'), h('span', {}, say(lang, 'listen')));
  const quiet = () => { reading?.(); reading = null; listen.querySelector('span').replaceChildren(...[say(lang, 'listen')].flat()); };
  listen.onclick = async () => {
    if (reading) { stop(); quiet(); return; }
    await voicesReady();
    if (!voiceFor(UI[lang].speech)) { novoice.hidden = false; novoice.scrollIntoView({ block: 'nearest' }); return; }
    listen.querySelector('span').replaceChildren(...[say(lang, 'stop')].flat());
    reading = speak(parts, { slow: letter.slow, ended: quiet });
  };
  const novoice = h('p', { class: 'box warn', hidden: true, role: 'status' }, say(lang, 'noVoice'));
  const change = (values) => { stop(); Object.assign(letter, values); on.redraw(); };

  const page = frame({
    field: 'money', title: '', chip: must, subtitle: x.from && `보낸 곳: ${x.from}`, bottom: listen,
  },
  h('div', { class: 'letter-tools' }, langSelect(letter, (value) => change({ lang: value })),
    h('label', { class: 'slow' }, h('input', { type: 'checkbox', checked: letter.slow, onclick: (event) => { stop(); quiet(); letter.slow = event.target.checked; } }), h('span', { class: 'mark' }, icon('check')), UI[lang].slow)),
  novoice,
  !ready && h('p', { class: 'box', role: 'status' }, '번역하고 있어요…'),
  x.fake && h('section', { class: 'box fake', role: 'alert' }, h('h2', {}, say(lang, 'fake')), h('p', {}, say(lang, 'real'))),
  unsure.length > 0 && h('section', { class: 'box warn' }, head('confirm'), h('ul', { class: 'dots' }, unsure.map((u) => h('li', {}, u)))),
  body,
  askBox({ letter }),
  x.words.length > 0 && h('section', { class: 'box' }, head('words'), h('dl', { class: 'words' }, x.words.map((w) => [h('dt', {}, w.word), h('dd', {}, text(w.easy))]))),
  h('section', { class: 'box' }, head('call'), listOf([
    ...x.phones.map((p) => h('a', { class: 'row', href: `tel:${p.number.replace(/[^\d+]/g, '')}` }, icon('phone'), h('span', { class: 'row-text' }, h('b', {}, `${p.who} ${p.number}`), h('small', {}, letter.reply ? '답변에 적힌 번호' : '종이에 적힌 번호')), icon('next'))),
    lang !== 'ko' && h('a', { class: 'row', href: `tel:${DANURI}` }, icon('phone'), h('span', { class: 'row-text' }, h('b', {}, `다누리콜센터 ${DANURI}`), h('small', { lang }, UI[lang].help)), icon('next')),
  ].filter(Boolean)), letterPlaces(x).map(placeBox), h('p', { class: 'note-in' }, say(lang, 'real'))),
  h('section', { class: 'box' }, h('h2', {}, say(lang, 'help2')), listOf([
    tool('write', 'chat', textOf, on.write), tool('share', 'people', textOf, () => share.showModal()),
    lang !== 'ko' && tool('name', 'talk', (code) => CARDS[code].name, on.cards), tool('center', 'home', textOf, on.center),
  ].filter(Boolean))),
  share,
  near.length > 0 && h('section', { class: 'box' }, h('h2', {}, '이름이 비슷한 지원이 앱에 있어요'), listOf(near.map((s) => rowButton({ key: s.id, field: s.field, onPress: () => on.item(s.id) }, glyph(s.icon), h('span', { class: 'row-text' }, h('b', {}, s.name), h('small', {}, '같은 지원인지는 확인이 필요해요')), icon('next'))))),
  h('details', { class: 'box origin' }, h('summary', {}, say(lang, 'korean')), h('p', { lang: 'ko' }, x.text)),
  h('p', { class: 'note' }, say(lang, 'check')),
  h('button', { type: 'button', class: 'danger', onclick: on.again }, letter.reply ? '결과 지우고 돌아가기' : '사진과 결과 지우고 새로 찍기'));
  page.querySelector('h1').replaceChildren(head1);
  page.addEventListener('placed', fill);
  return page;
}
