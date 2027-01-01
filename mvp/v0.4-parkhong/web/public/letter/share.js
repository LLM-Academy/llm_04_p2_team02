// 가족이나 복지사에게 요약을 보내는 창. 보낼 글을 먼저 보여주고, 사람이 고친 뒤 직접 보낸다.
import { h } from '../ui/dom.js';
import { say, sendButtons, textOf } from './api.js';
import { UI } from './langs.js';
import { shareText } from './sheet.js';

export function shareDialog({ letter, today }) {
  const { lang, result: x } = letter, made = letter.made[lang] ?? {};
  const write = (code) => shareText(x, { lang: code, made: code === 'ko' ? {} : made, today, word: (key) => textOf(code, key) });
  const area = h('textarea', { class: 'line-input', rows: 12, name: 'share', 'aria-label': textOf(lang, 'share'), value: write('ko') });
  const pick = (code) => h('button', { type: 'button', lang: code, 'aria-pressed': String(code === 'ko'), onclick: (event) => {
    area.value = write(code);
    for (const b of event.target.parentNode.children) b.setAttribute('aria-pressed', String(b === event.target));
  } }, UI[code].name);
  const box = h('dialog', { class: 'show-card' }, h('h2', { tabindex: -1, autofocus: true }, say(lang, 'share')), h('p', { class: 'note-in' }, say(lang, 'shareNote')),
    lang !== 'ko' && h('div', { class: 'choices' }, pick('ko'), pick(lang)),
    area, sendButtons({ lang, area }), h('button', { type: 'button', class: 'big', onclick: () => box.close() }, '닫기 · OK'));
  return box;
}
