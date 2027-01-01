// 말소리를 글로 바꾼다. 브라우저에 있는 기능이라, 브라우저에 따라 말소리가 그 회사의 서버로 간다. 그래서 처음 쓸 때 알리고 시작한다.
import { h, icon } from '../ui/dom.js';
import { UI } from './langs.js';
import { say } from './api.js';
import { stop } from './speak.js';

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
let now = null, told = false;

export function stopTalking() {
  now?.abort();
  now = null;
}

// 기기 안에서 바꿀 수 있으면 밖으로 보내지 않는다.
async function inDevice(tag) {
  try {
    return await Recognition.available?.({ langs: [tag], processLocally: true }) === 'available';
  } catch {
    return false;
  }
}

// 말로 적는 버튼. 이 기능이 없는 브라우저면 null이고, 글로 적는 칸만 남는다. 들은 말은 onText로 넘긴다.
export function talkButton({ lang, onText }) {
  if (!Recognition) return null;
  const status = h('div', { role: 'status' });
  const button = h('button', { type: 'button', class: 'second mic', onclick: press }, icon('mic'), h('span', {}, say(lang, 'talk')));
  const quiet = (...text) => { button.classList.remove('on'); button.querySelector('span').replaceChildren(...[say(lang, 'talk')].flat()); status.replaceChildren(...text.flat()); };

  async function start() {
    told = true;
    stop();
    stopTalking();
    const tag = UI[lang].speech, mine = new Recognition();
    now = mine;
    let heard = '';
    Object.assign(mine, { lang: tag, interimResults: true, maxAlternatives: 1 });
    button.classList.add('on');
    button.querySelector('span').replaceChildren(...[say(lang, 'stop')].flat());
    status.replaceChildren(h('p', { class: 'hearing' }, say(lang, 'hearing')));
    mine.onresult = ({ results }) => {
      heard = [...results].map(([best]) => best.transcript).join(' ').trim();
      status.replaceChildren(h('p', { class: 'hearing', lang }, heard));
    };
    mine.onend = () => {
      if (now !== mine) { quiet(); return; }
      now = null;
      if (heard) { quiet(); onText(heard); } else quiet(h('p', {}, say(lang, 'notHeard')));
    };
    if (await inDevice(tag)) mine.processLocally = true;
    if (now !== mine) return;
    try { mine.start(); } catch { mine.onend(); }
  }
  function press() {
    if (now) { now.stop(); return; }
    if (told) { start(); return; }
    status.replaceChildren(h('div', { class: 'mic-note' }, h('p', {}, say(lang, 'micNote')), h('button', { type: 'button', class: 'second', onclick: start }, say(lang, 'micOk'))));
  }
  return h('div', {}, button, status);
}
