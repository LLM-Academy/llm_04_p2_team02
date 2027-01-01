// 결과와 내 계획 화면에서 함께 쓰는 조각들.
import { phonesOf, words } from '../rules/words.js';
import { h, icon, lines } from './dom.js';

export const heading = (text) => h('h1', { id: 'title', tabindex: -1 }, lines(text));
export const glyph = (name) => h('span', { class: 'glyph' }, icon(name));
// 로고. 그림 둘레에 빈자리가 있어 style.css에서 왼쪽으로 조금 당긴다.
export const logo = () => h('img', { class: 'logo', src: '/logo.svg', alt: '광클', width: 356, height: 140 });
export const small = (text) => text && h('small', {}, words(text));
export const section = (title, ...children) => h('section', { class: 'box' }, h('h2', {}, title), children);
export const listOf = (rows) => h('ul', { class: 'rows' }, rows.map((row) => h('li', {}, row)));
// 맞는 조건(done)이면 체크, 확인할 것이면 물음표가 붙는 목록
export const marks = (items, done) => h('ul', { class: `marks${done ? ' done' : ''}` }, items.map((text) => h('li', {}, words(text))));

// 누르면 다른 화면으로 가는 한 줄. key는 돌아왔을 때 누르던 줄을 찾는 이름.
export const rowButton = ({ key, field, onPress }, ...children) =>
  h('button', { type: 'button', class: 'row', 'data-key': key, 'data-field': field, onclick: onPress }, children);

// 신청 안내와 확인할 것에 적힌 번호들. 없으면 아무것도 보이지 않는다.
export function phoneSection(x) {
  const phones = phonesOf(x);
  return phones.length > 0 && section('전화로 물어보기', listOf(phones.map(({ gu, number }) =>
    h('a', { class: 'row', href: `tel:${number}` }, icon('phone'), h('span', { class: 'row-text' }, h('b', {}, `${gu || '전화'} ${number}`)), icon('next')))));
}

const backRow = (text) => h('header', { class: 'top' }, h('div', { class: 'top-row' },
  h('button', { type: 'button', class: 'back', onclick: () => history.back() }, icon('back'), text)));

// 안쪽 화면의 틀: 뒤로 가기, 제목이 든 색 카드, 그 아래의 카드들. bottom은 아래에 붙는 큰 버튼.
export function frame({ field, title, subtitle, chip, otter, bottom }, ...children) {
  return h('div', { class: 'page detail' },
    backRow('뒤로'),
    h('div', { class: 'body' },
      h('div', { class: 'title' }, h('div', { class: 'head', 'data-field': field },
        h('div', {}, chip, heading(words(title)), subtitle && h('p', {}, subtitle)),
        otter && h('img', { src: '/images/otter_paper.webp', alt: '', width: 267, height: 299 }))),
      h('div', { class: 'content' }, children)),
    bottom && h('footer', { class: 'bottom' }, bottom));
}

// 고르는 화면의 틀: 조건 고르기처럼 큰 제목만 있다. otter는 제목 옆의 수달, back은 뒤로 가기의 글(빈 글이면 없음).
export function pickFrame({ title, subtitle, bottom, back = '뒤로', otter }, ...children) {
  return h('div', { class: 'page' },
    back ? backRow(back) : h('header', { class: 'top' }),
    h('div', { class: 'body' },
      h('div', { class: 'title' },
        otter ? h('div', { class: 'with-otter' }, heading(title), h('img', { src: '/images/otter_look.webp', alt: '', width: 382, height: 480 })) : heading(title),
        h('p', {}, subtitle)),
      h('div', { class: 'content' }, children)),
    h('footer', { class: 'bottom' }, bottom));
}
