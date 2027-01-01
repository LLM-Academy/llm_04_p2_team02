// 결과 화면의 "이 종이에 대해 물어보세요". 종이에 적힌 것만 답하고, 근거가 된 글을 함께 보여준다.
import { h, icon } from '../ui/dom.js';
import { errorText, post, quoted, say, textOf, translated } from './api.js';
import { UI } from './langs.js';
import { speak, voiceFor, voicesReady } from './speak.js';
import { talkButton } from './talk.js';

export const MAX_QUESTION = 200;

export function askBox({ letter }) {
  const { lang, result: x } = letter, asked = letter.asked ??= [];
  const list = h('div', { class: 'asked-list' }), busy = h('p', { role: 'status' });
  const input = h('input', { type: 'text', class: 'line-input', name: 'question', maxlength: MAX_QUESTION, lang, 'aria-label': textOf(lang, 'ask'), autocomplete: 'off', enterkeyhint: 'send' });
  let working = false;

  const spoken = (a) => (a.found ? [{ text: a.made[lang] ?? a.answer, tag: a.made[lang] ? UI[lang].speech : 'ko-KR' }] : [{ text: textOf(lang, 'noAnswer'), tag: UI[lang].speech }]);
  const read = async (a) => { await voicesReady(); if (voiceFor(spoken(a)[0].tag)) speak(spoken(a), { slow: letter.slow, ended() {} }); };
  const card = (a) => h('div', { class: 'answer' }, h('p', { class: 'asked' }, a.question),
    a.found ? [h('p', { class: 'bold' }, a.made[lang] ? [h('span', { lang }, a.made[lang]), h('small', { class: 'ko', lang: 'ko' }, a.answer)] : a.answer), h('p', { class: 'quote' }, quoted(), a.quote)] : h('p', { class: 'bold' }, say(lang, 'noAnswer')),
    h('button', { type: 'button', class: 'open', onclick: () => read(a) }, icon('sound'), h('span', { lang }, UI[lang].listen)));
  const draw = () => list.replaceChildren(...asked.map(card));

  async function put(question, byVoice) {
    if (working || !question.trim()) return;
    working = true;
    busy.textContent = `${UI[lang].reading}…`;
    try {
      const got = await post({ question: question.trim().slice(0, MAX_QUESTION), text: x.text });
      const made = got.found ? (await translated(lang, [got.answer]))[got.answer] : null;
      const entry = { question: question.trim(), ...got, made: made ? { [lang]: made } : {} };
      asked.unshift(entry);
      input.value = '';
      busy.textContent = '';
      draw();
      if (byVoice && list.isConnected) read(entry);
    } catch (error) {
      console.error('묻기:', error.message);
      busy.replaceChildren(...[errorText(lang, error)].flat());
    }
    working = false;
  }
  draw();
  return h('section', { class: 'box ask' }, h('h2', {}, say(lang, 'ask')),
    talkButton({ lang, onText: (text) => { input.value = text; put(text, true); } }),
    h('form', { class: 'ask-form', onsubmit: (event) => { event.preventDefault(); put(input.value); } }, input, h('button', { type: 'submit', class: 'second' }, textOf(lang, 'askGo'))),
    h('div', { class: 'choices' }, ['q1', 'q2', 'q3'].map((key) => h('button', { type: 'button', lang, onclick: () => put(textOf(lang, key)) }, textOf(lang, key)))),
    busy, list);
}
