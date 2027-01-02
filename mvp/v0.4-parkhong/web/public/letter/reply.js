// 기관에서 받은 답변을 붙여 넣으면 쉬운 말로 풀어 주는 화면. 결과는 공문 풀이 결과 화면에서 보여준다.
import { h, icon } from '../ui/dom.js';
import { frame } from '../ui/parts.js';
import { errorText, post, say, textOf } from './api.js';
import { UI } from './langs.js';

const MAX_TEXT = 6000;
const FAKE = 'https://www.acrc.go.kr/board.es?mid=a10402010000&bid=4A&list_no=43098&act=view'; // 국민권익위원회 2022-12-02. 2027-01-01 확인

// 메일이 오면 어떻게 보일지 보여주는 가상 메일. 누리구는 없는 곳이다.
export const SAMPLE = `제목: [누리구청] 문의하신 내용에 대한 답변입니다 (가상 메일)

안녕하십니까? 누리구청 청년정책과입니다.
문의하신 2027년 청년 이사비 지원사업의 서류 제출 기한에 대하여 아래와 같이 답변드립니다.

1. 신청 기간(2027. 1. 22.)의 연장은 불가합니다.
2. 다만, 기간 내 신청서를 접수하신 경우에 한하여 이사비 지출 증빙서류는 2027. 1. 29.(금) 18:00까지 보완 제출이 가능합니다.
3. 보완 서류는 주소지 관할 동 행정복지센터에 방문하여 제출하시기 바랍니다.

기한 내 보완하지 않을 경우 신청이 반려될 수 있음을 알려드립니다.
문의: 누리구청 청년정책과 (062-000-0123)`;

export function letterReplyScreen({ letter, on }) {
  const { lang } = letter;
  const busy = h('p', { class: 'error', role: 'alert' });
  const area = h('textarea', { class: 'line-input', rows: 9, name: 'reply', maxlength: MAX_TEXT, lang: 'ko', 'aria-label': textOf(lang, 'replyPaste'), value: letter.replyDraft ?? '', oninput: () => { letter.replyDraft = area.value; } });
  const go = h('button', { type: 'button', class: 'big', 'data-key': 'read', onclick: read }, say(lang, 'go'));
  async function read() {
    if (area.value.trim().length < 20) { busy.replaceChildren(...[say(lang, 'replyPaste')].flat()); area.focus(); return; }
    go.disabled = true;
    go.replaceChildren(`${UI[lang].reading}…`);
    busy.textContent = '';
    let problem;
    try {
      const result = await post({ reply: area.value.trim().slice(0, MAX_TEXT) });
      if (result.kind === 'letter') {
        Object.assign(letter, { result, reply: true, made: {}, asked: [] });
        delete letter.drafts[''];
        if (on.here()) { on.open(); return; }
      } else problem = '기관이 보낸 답변으로 보이지 않아요. 답변 내용을 모두 붙여 넣었는지 확인해 주세요.';
    } catch (error) {
      console.error('답변 풀이:', error.message);
      problem = errorText(lang, error);
    }
    busy.replaceChildren(...[problem ?? ''].flat());
    go.disabled = false;
    go.replaceChildren(...[say(lang, 'go')].flat());
  }
  const sample = () => { area.value = SAMPLE; letter.replyDraft = SAMPLE; read(); };

  return frame({ field: 'home', title: textOf(lang, 'reply'), subtitle: lang !== 'ko' && textOf('ko', 'reply'), bottom: [busy, go] },
    h('section', { class: 'box' }, h('h2', {}, say(lang, 'replyPaste')), area,
      h('p', { class: 'note-in' }, '이름, 주소, 연락처는 지우고 붙여 넣으세요. 글은 구글의 AI(Gemini)로 보내고, 이 앱은 저장하지 않아요.'),
      h('button', { type: 'button', class: 'second', onclick: on.photo }, '캡처한 사진으로 풀기')),
    h('section', { class: 'box' }, h('h2', {}, '국민신문고에서 답을 받았다면'), h('ul', { class: 'dots' },
      h('li', {}, '메일에 답변 내용이 없으면 국민신문고에 로그인해 "나의 민원"에서 복사하세요.'),
      h('li', {}, '국민신문고 메일은 webmaster@epeople.go.kr에서 와요. 네이버 로그인을 하라고 하면 가짜 메일일 수 있어요. ', h('a', { class: 'from', href: FAKE, target: '_blank', rel: 'noopener noreferrer' }, '국민권익위원회 안내', h('span', { class: 'hidden' }, ' (새 창)'))))),
    h('section', { class: 'box example' }, h('span', { class: 'chip' }, '예시 · 아직 없는 기능'), h('h2', {}, '나중에는 메일이 오면 이렇게 알려 드리려고 해요'),
      h('button', { type: 'button', class: 'mail-card', 'data-key': 'sample', onclick: sample }, icon('bell'), h('span', {}, h('b', {}, '누리구청에서 답변이 왔어요'), h('small', {}, '누르면 쉬운 말로 풀어 드려요')), icon('next')),
      h('p', { class: 'note-in' }, '가상 메일이에요. 지금은 메일함과 연결되어 있지 않아 직접 붙여 넣어야 해요. 누르면 이 가상 답변을 실제로 풀어 봐요.')));
}
