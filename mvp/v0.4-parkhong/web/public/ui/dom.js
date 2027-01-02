// 화면 조각을 만드는 작은 도구.
import { ICONS } from './icons.js';

// h('p', { class: 'hint', onclick: … }, '글', 다른 조각)
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key === 'checked' || key === 'value' || key === 'selected') element[key] = value;
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

export function svg(tag, attributes, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.append(...children);
  return element;
}

// 선 아이콘. 옆에 늘 글이 있어서 화면 읽기에서는 건너뛴다.
export const icon = (name) => svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));

// 줄바꿈(\n)이 든 글을 나눠 적는다.
export const lines = (text) => text.split('\n').flatMap((line, i) => (i ? [h('br'), line] : [line]));
