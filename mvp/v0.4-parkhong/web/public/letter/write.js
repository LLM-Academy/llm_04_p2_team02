// 기관에 보낼 문의 글, 문자, 전화 대본을 써 주는 화면. 이용자가 고쳐서 직접 복사하거나 보낸다. 앱이 대신 보내거나 전화를 걸지 않는다.
// 공문 풀이 결과와 지원 상세 화면에서 연다. source: { title, text, phones: [{ who, number }] }
import { h, icon } from '../ui/dom.js';
import { frame, listOf } from '../ui/parts.js';
import { errorText, post, say, sendButtons, textOf, translated } from './api.js';
import { UI } from './langs.js';
import { emailBox, sendMail, withEmail } from './mail.js';
import { speak, stop, voiceFor, voicesReady } from './speak.js';
import { talkButton } from './talk.js';

export const MAX_WANT = 300, MAX_TEXT = 6000;
const PETITION = 'https://www.epeople.go.kr/';

export const newDraft = () => ({ want: '', out: null, made: {} });

// 지원 자료에서 문의에 쓸 것만 적는다. 내 조건(나이, 소득 등)은 넣지 않는다.
export const supportText = (x) => [x.name, `내용: ${x.get}`, `신청: ${x.when}`, x.quote && `공고 문장: ${x.quote}`].filter(Boolean).join('\n').slice(0, MAX_TEXT);

export function letterWriteScreen({ lang, source, draft, email, on }) {
  const area = h('textarea', { class: 'line-input', rows: 3, name: 'want', maxlength: MAX_WANT, lang, 'aria-label': textOf(lang, 'writeWhat'), value: draft.want, oninput: () => { draft.want = area.value; } });
  const busy = h('p', { class: 'error', role: 'alert' });
  const add = (text) => { area.value = [area.value.trim(), text].filter(Boolean).join(', ').slice(0, MAX_WANT); draft.want = area.value; };

  async function make() {
    if (!draft.want.trim()) { busy.textContent = textOf(lang, 'writeWhat'); area.focus(); return; }
    go.disabled = true;
    busy.textContent = '';
    go.replaceChildren(`${UI[lang].reading}…`);
    try {
      const out = await post({ want: draft.want.trim(), text: source.text });
      if (out.failed) throw new Error('쓸 글이 없음');
      const lines = [...new Set([...out.post.split(/\n+/), out.sms, ...out.call].filter(Boolean))];
      const made = await translated(lang, lines);
      if (out.post) out.post = withEmail(out.post, email.get());
      Object.assign(draft, { out, made, first: null });
      if (on.here()) { on.redraw(); const page = document.querySelector('.body'); page.scrollTop += document.querySelector('.written').getBoundingClientRect().top - page.getBoundingClientRect().top; }
    } catch (error) {
      console.error('문의 글:', error.message);
      busy.replaceChildren(...[errorText(lang, error)].flat());
      go.disabled = false;
      go.replaceChildren(...[say(lang, 'writeGo')].flat());
    }
  }
  const go = h('button', { type: 'button', class: 'big', 'data-key': 'make', onclick: make }, say(lang, 'writeGo'));

  const { out, made } = draft;
  // 고친 글은 draft에 남겨 화면을 오가도 그대로 있다.
  const written = (key, rows, mine) => {
    const text = areas[key] = h('textarea', { class: 'line-input', rows, lang: 'ko', 'aria-label': textOf('ko', key), value: out[key], oninput: () => { out[key] = text.value; } });
    return h('section', { class: 'box' }, h('h2', {}, say(lang, key)), key === 'post' && out.title && h('p', { class: 'bold' }, '제목: ', out.title), text, mine.length > 0 && h('p', { class: 'mine', lang }, mine.join(' ')), sendButtons({ lang, area: text }),
      key === 'sms' && h('p', { class: 'note-in' }, '종이에 적힌 번호가 일반 전화면 문자를 받지 못할 수 있어요.'));
  };
  const areas = {};
  const petition = h('a', { class: 'from', href: PETITION, target: '_blank', rel: 'noopener noreferrer' }, '국민신문고 열기', h('span', { class: 'hidden' }, ' (새 창)'));
  const mine = (lines) => lines.map((ko) => made[ko]).filter(Boolean);
  const first = draft.first ??= out && { post: out.post.split(/\n+/), sms: [out.sms] }; // 번역은 처음 쓴 글의 것이다
  const aloud = async () => { await voicesReady(); if (voiceFor('ko-KR')) speak(out.call.map((text) => ({ text, tag: 'ko-KR' })), { slow: true, ended() {} }); else told.textContent = '이 기기에는 한국어 목소리가 없어요.'; };
  const told = h('p', { role: 'status' });

  return frame({ field: 'home', title: textOf(lang, 'write'), subtitle: lang === 'ko' ? source.title : [h('span', { lang: 'ko' }, textOf('ko', 'write')), h('br'), source.title], bottom: [busy, go] },
    h('section', { class: 'box' }, h('h2', {}, say(lang, 'writeWhat')),
      h('div', { class: 'choices' }, ['w1', 'w2', 'w3'].map((key) => h('button', { type: 'button', lang, onclick: () => add(textOf(lang, key)) }, textOf(lang, key)))),
      area, talkButton({ lang, onText: add }),
      h('p', { class: 'note-in' }, '적은 말과 안내 글을 구글의 AI(Gemini)로 보내요. 이름, 주민등록번호, 연락처는 적지 마세요.')),
    out && [h('p', { class: 'box warn written' }, say(lang, 'fix')),
      !(out.post && out.sms && out.call.length) && h('p', { class: 'box' }, '검사를 통과하지 못해 뺀 글이 있어요. 필요하면 다시 만들어 주세요.'),
      out.post && [written('post', 9, mine(first.post)), sendMail({ lang, say, draft, source, petition, area: () => areas.post })], out.sms && written('sms', 4, mine(first.sms)),
      out.call.length > 0 && h('section', { class: 'box' }, h('h2', {}, say(lang, 'phone')),
        h('ol', { class: 'steps' }, out.call.map((ko) => h('li', {}, h('span', { lang: 'ko' }, ko), made[ko] && h('small', { class: 'ko', lang }, made[ko])))),
        h('button', { type: 'button', class: 'second mic', onclick: aloud }, icon('sound'), h('span', {}, '한국어로 들어 보기')), told,
        source.phones.length > 0 && listOf(source.phones.map((p) => h('a', { class: 'row', href: `tel:${p.number.replace(/[^\d+]/g, '')}`, onclick: stop }, icon('phone'), h('span', { class: 'row-text' }, h('b', {}, `${p.who} ${p.number}`.trim())), icon('next')))))],
    emailBox({ email, reply: on.reply, changed: () => { if (out?.post) { out.post = withEmail(out.post, email.get()); areas.post.value = out.post; } } }));
}
