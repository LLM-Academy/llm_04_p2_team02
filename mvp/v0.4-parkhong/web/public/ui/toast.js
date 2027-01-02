// 화면 아래에 잠시 나오는 알림. undo를 넘기면 "되돌리기"가 붙는다.
import { h } from './dom.js';

const place = document.querySelector('#toast');
let closing = null;

// 큰 버튼과 그 위의 안내를 가리지 않게 바로 위에 둔다. 화면을 바꾸면 버튼도 바뀌므로 다시 부른다.
export function settle() {
  place.style.bottom = `${(document.querySelector('.bottom')?.offsetHeight ?? 0) + 12}px`;
}

export function toast(text, undo) {
  clearTimeout(closing);
  settle();
  place.replaceChildren(h('p', {}, h('span', {}, text),
    undo && h('button', { type: 'button', onclick: () => { place.replaceChildren(); undo(); } }, '되돌리기')));
  closing = setTimeout(() => place.replaceChildren(), 6000);
}
