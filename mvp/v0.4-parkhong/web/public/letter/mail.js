// 이메일로 묻고 답 받기: 답 받을 이메일 등록, 보낼 주소 찾기, 내 메일 앱 열기.
// 앱은 메일을 보내지도, 메일함을 열어 보지도 않는다. 이용자가 자기 메일 앱에서 확인하고 보낸다.
import { h, icon } from '../ui/dom.js';

const ADDRESS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
export const isEmail = (text) => new RegExp(`^${ADDRESS.source}$`).test(text) && text.length <= 100;
// 글에 적힌 이메일 주소. 지어내지 않도록 글에 있는 것만 쓴다.
export const emailsIn = (text) => [...new Set(text.match(new RegExp(ADDRESS.source, 'g')) ?? [])];
export const mailLink = (to, title, body) => `mailto:${to.replace(/[?&%#]/g, encodeURIComponent)}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
// 글 끝에 답 받을 주소를 적는다. 주소를 지우면 그 줄도 지운다.
export const withEmail = (post, email) => post.replace(/\n\n답 받을 이메일: \S+$/, '') + (email ? `\n\n답 받을 이메일: ${email}` : '');

// 선택 사항과 문의 글 화면에서 쓰는 등록 칸. email: { get(), set(주소) → 저장했는지 }
export function emailBox({ email, changed = () => {}, reply }) {
  const box = h('section', { class: 'box email' });
  const draw = (told = '') => {
    const now = email.get();
    const status = h('p', { class: 'told', role: 'status' }, told);
    const save = (value, done) => { const ok = email.set(value); draw(ok ? done : '이 브라우저에는 저장할 수 없어요.'); if (ok) changed(); };
    if (now) {
      box.replaceChildren(h('h2', {}, '답 받을 이메일'), h('p', { class: 'bold' }, now), h('p', {}, '문의 글 끝에 이 주소를 넣어 드려요. 답변 메일이 오면 내용을 복사해 붙여 넣으세요. 쉬운 말과 마감일로 정리해 드려요.'),
        ...[reply && h('button', { type: 'button', class: 'second', onclick: reply }, '받은 답변 쉽게 풀기')].filter(Boolean),
        h('button', { type: 'button', class: 'plain', onclick: () => save('', '이메일을 지웠어요.') }, '이메일 지우기'), status);
      return;
    }
    const input = h('input', { type: 'email', class: 'line-input', name: 'email', maxlength: 100, autocomplete: 'email', placeholder: 'name@example.com', 'aria-label': '답 받을 이메일' });
    const enter = (event) => { event.preventDefault(); const value = input.value.trim(); if (isEmail(value)) save(value, '등록했어요.'); else { status.textContent = '이메일 주소를 다시 확인해 주세요.'; input.focus(); } };
    box.replaceChildren(h('h2', {}, '이메일을 등록할까요? ', h('small', {}, '선택')),
      h('p', {}, '등록하면 문의나 민원의 결과를 보기 편해요. 문의 글에 답 받을 주소가 들어가고, 받은 답변을 붙여 넣으면 쉬운 말과 마감일로 정리해 드려요.'),
      h('form', { class: 'ask-form', novalidate: true, onsubmit: enter }, input, h('button', { type: 'submit', class: 'second' }, '등록')), status,
      h('p', { class: 'note-in' }, '이메일은 이 기기에만 저장하고 언제든 지울 수 있어요. 앱이 메일함을 열어 보지는 않아요.'));
  };
  draw();
  return box;
}

// 보낼 이메일 칸. 주소를 찾았으면 내 메일 앱을 열고, 없으면 그 글로 어떻게 하면 되는지 차례로 알려 준다.
export function sendMail({ lang, say, draft, source, area, petition }) {
  const known = emailsIn(source.text);
  draft.to ??= known[0] ?? '';
  const status = h('p', { class: 'told', role: 'status' });
  const input = h('input', { type: 'email', class: 'line-input', name: 'to', maxlength: 100, autocomplete: 'off', placeholder: '받는 기관의 이메일', 'aria-label': '받는 기관의 이메일', value: draft.to, oninput: () => { draft.to = input.value.trim(); } });
  const open = () => {
    if (!isEmail(draft.to)) { status.textContent = '받는 이메일 주소를 다시 확인해 주세요.'; input.focus(); return; }
    h('a', { href: mailLink(draft.to, draft.out.title || '문의드립니다', area().value) }).click();
    status.textContent = '메일 앱이 열리면 받는 곳과 내용을 확인하고 직접 보내세요. 열리지 않으면 글을 복사해 붙여 넣으세요.';
  };
  const form = [input, h('button', { type: 'button', class: 'second mic', onclick: open }, icon('chat'), h('span', {}, '내 메일 앱에서 열기')), status];
  if (known.length) return h('section', { class: 'box' }, h('h2', {}, say(lang, 'email')), h('p', {}, '안내에 적힌 주소예요. 담당하는 곳이 맞는지 확인하세요.'), form);
  return h('section', { class: 'box' }, h('h2', {}, say(lang, 'email')), h('p', { class: 'bold' }, say(lang, 'noEmail')),
    h('ol', { class: 'steps' },
      h('li', {}, '위의 문의 글을 복사하세요.'),
      h('li', {}, '국민신문고를 열고 로그인이나 본인 인증을 한 뒤, 민원 신청 칸에 붙여 넣으세요. ', petition),
      h('li', {}, source.phones.length ? '급하면 아래 전화 대본을 보며 담당하는 곳에 전화하세요.' : '급하면 아래 전화 대본을 보며 전화하세요. 어디에 물을지 모르면 정부민원안내콜센터 110에 물어보세요.')),
    h('details', { class: 'known-mail' }, h('summary', {}, '받는 이메일을 알고 있어요'), form));
}
