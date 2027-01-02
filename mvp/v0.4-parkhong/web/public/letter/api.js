// 공문 풀이 화면들이 함께 쓰는 것: 서버에 묻기, 두 언어로 적기, 글 복사하고 보내기.
import { h } from '../ui/dom.js';
import { HELP } from './help.js';
import { UI } from './langs.js';

const WAIT = 60_000;

export async function post(body, signal) {
  const res = await fetch('/api/letter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.any([AbortSignal.timeout(WAIT), signal].filter(Boolean)) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

// 한국어 줄들을 고른 언어로. 번역하지 못한 줄은 null.
export async function translated(lang, lines) {
  if (lang === 'ko' || !lines.length) return {};
  try {
    const { lines: got } = await post({ lang, lines });
    return Object.fromEntries(lines.map((ko, i) => [ko, got[i]]));
  } catch (error) {
    console.error('번역:', error.message);
    return {};
  }
}

// 붙여 넣은 답변을 풀 때는 한국어 글의 "종이"를 "답변"으로 바꿔 적는다.
let reply = false;
export const speakOf = (isReply) => { reply = isReply; };
const textIn = (text) => (reply ? text.replaceAll('종이나', '답변이나').replaceAll('종이', '답변') : text);
export const quoted = () => textIn('종이에 적힌 글: ');
export const textOf = (lang, key) => { const text = UI[lang][key] ?? HELP[lang][key]; return lang === 'ko' ? textIn(text) : text; };
// 고른 언어로 크게, 한국어를 그 아래 작게. 한국어를 고르면 한 번만.
export const say = (lang, key) => (lang === 'ko' ? textOf('ko', key) : [h('span', { lang }, textOf(lang, key)), h('small', { class: 'ko', lang: 'ko' }, textOf('ko', key))]);

export const errorText = (lang, error) => (error.message === '429' ? '지금은 쓰는 사람이 많아요. 1분쯤 뒤에 다시 해 주세요.'
  : error.message === '503' ? '이 서버에는 아직 AI 키가 없어 쓸 수 없어요.' : say(lang, 'fail'));

// 글상자의 글을 복사하거나 휴대폰의 보내기 창으로 넘긴다. 앱이 직접 보내지는 않는다.
export function sendButtons({ lang, area }) {
  const told = h('p', { class: 'told', role: 'status' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(area.value);
      told.replaceChildren(...[say(lang, 'copied')].flat());
    } catch {
      area.focus();
      area.select();
      told.textContent = '글을 골라 두었어요. 길게 눌러 복사해 주세요.';
    }
  };
  const send = () => navigator.share({ text: area.value }).catch((error) => { if (error.name !== 'AbortError') copy(); });
  return h('div', {}, h('div', { class: 'send-buttons' },
    h('button', { type: 'button', class: 'second', onclick: copy }, say(lang, 'copy')),
    typeof navigator.share === 'function' && h('button', { type: 'button', class: 'second', onclick: send }, say(lang, 'send'))), told);
}
