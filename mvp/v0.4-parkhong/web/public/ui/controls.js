// 조건 고르기에서 쓰는 고르는 칸들. (app/lib/ui/setup/controls.dart, gu_map.dart를 옮김)
// 고르는 칸은 모두 브라우저의 라디오와 체크박스라서 키보드와 화면 읽기로도 고를 수 있다.
import { h, icon, svg } from './dom.js';

// 질문 하나. key는 답이 빠졌을 때 찾아가는 이름.
export function question(key, title, child, hint) {
  return h('section', { class: 'question', 'data-q': key, role: 'group', 'aria-label': title },
    h('h2', {}, title, hint && h('small', {}, hint)), child);
}

// 여러 개를 고르는 칸들
export const checks = ({ name, options, picked, onPick }) => h('div', { class: 'choices many' }, options.map(([value, text]) =>
  h('label', { class: 'choice' }, h('input', { type: 'checkbox', name, value, checked: picked.has(value), onclick: () => onPick(value) }), h('span', {}, text))));

// 하나만 고르는 칸들. options는 [값, 글]. 마지막 줄이 모자라면 마지막 칸을 넓힌다.
export function choices({ name, options, value, columns = 3, wideFirst = false, onPick }) {
  const box = h('div', { class: 'choices' });
  box.style.setProperty('--columns', columns);
  const used = (options.length - (wideFirst ? 1 : 0)) % columns;
  for (const [i, [key, text]] of options.entries()) {
    const label = h('label', { class: 'choice' },
      h('input', { type: 'radio', name, value: key, checked: key === value, onclick: () => onPick(key) }), h('span', {}, text));
    if (wideFirst && i === 0) label.style.gridColumn = '1 / -1';
    else if (i === options.length - 1 && used) label.style.gridColumn = `span ${columns - used + 1}`;
    box.append(label);
  }
  return box;
}

// 아이콘과 이름이 있는 큰 칸. 고르면 바로 아래에 이어서 묻는 것(more)이 열린다.
export function pickCard({ name, value, title, subtitle, glyph, tint, on, many = false, onPick, more = [] }) {
  return h('div', { class: `card${on ? ' on' : ''}` },
    h('label', { class: 'card-head' },
      h('input', { type: many ? 'checkbox' : 'radio', name, value, checked: on, onclick: () => onPick(!on) }),
      glyph && h('span', { class: `glyph ${tint}` }, icon(glyph)),
      h('span', { class: 'card-text' }, h('b', {}, title), subtitle && h('small', {}, subtitle)),
      h('span', { class: `mark${many ? '' : ' round'}` }, icon('check'))),
    on && more.length > 0 && h('div', { class: 'card-more' }, more));
}

// 만 나이. 숫자를 바로 적거나 한 살씩 바꾼다. 범위를 벗어난 숫자는 null로 알린다.
export function ageStepper({ value, min, max, initial, label, onChange }) {
  let age = value;
  const input = h('input', { type: 'text', inputmode: 'numeric', maxlength: 2, placeholder: '00', autocomplete: 'off', 'aria-label': label, value: value ?? '' });
  const set = (next) => {
    age = next;
    onChange(next);
  };
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '');
    const n = Number(input.value);
    set(input.value && n >= min && n <= max ? n : null);
  });
  const step = (by) => {
    const next = age === null ? initial : Math.min(max, Math.max(min, age + by));
    input.value = next;
    set(next);
  };
  const button = (glyph, text, by) => h('button', { type: 'button', class: 'step', 'aria-label': text, onclick: () => step(by) }, icon(glyph));
  return h('div', { class: 'age', 'data-q': 'age' },
    button('minus', '한 살 줄이기', -1),
    h('span', { class: 'age-value' }, '만', input, '세'),
    button('plus', '한 살 늘리기', 1));
}

// 나이 길. 19세, 34세, 39세에서 되는 지원이 달라진다. 꾸미는 그림이라 화면 읽기에서는 건너뛴다.
export function ageLine() {
  const at = (n) => `${((Math.min(45, Math.max(15, n)) - 15) / 30) * 100}%`;
  const span = h('i', { class: 'line-span' });
  span.style.left = at(19);
  span.style.right = `calc(100% - ${at(39)})`;
  const dots = [19, 34, 39].map((n) => {
    const dot = h('span', { class: 'line-dot' }, h('i'), `${n}세`);
    dot.style.left = at(n);
    return dot;
  });
  const now = h('b', { class: 'line-now', hidden: true });
  const element = h('div', { class: 'age-line', 'aria-hidden': 'true' }, span, dots, now);
  const show = (age) => {
    now.hidden = age === null;
    if (age === null) return;
    now.textContent = age;
    now.style.left = at(age);
  };
  return { element, show };
}

// 년이나 월을 고르는 칸.
export function pickNumber({ name, unit, label, values, value, onPick }) {
  const select = h('select', { name, 'aria-label': label, onchange: () => onPick(Number(select.value)) },
    h('option', { value: '', disabled: true, hidden: true, selected: value === null }, unit),
    values.map((n) => h('option', { value: n, selected: n === value }, `${n}${unit}`)));
  return h('span', { class: `number${value === null ? '' : ' on'}` }, select, icon('down'));
}

// 간단하게 그린 광주 다섯 구: 모양과 이름을 적을 자리. 실제 지도와 다르다.
const GU_SHAPES = {
  북구: ['M203 1 338 48 353 150 259 173 153 103 83 50Z', 247, 86],
  광산구: ['M83 50 153 103 134 198 153 296 67 334 10 248 2 113Z', 74, 192],
  서구: ['M153 103 259 173 204 266 153 296 134 198Z', 184, 203],
  동구: ['M259 173 353 150 359 273 278 334 204 266Z', 285, 247],
  남구: ['M204 266 278 334 215 409 105 391 67 334 153 296Z', 172, 352],
};
const MAP = { width: 362, height: 412 };

export function guMap({ value, onPick }) {
  const drawing = svg('svg', { viewBox: `0 0 ${MAP.width} ${MAP.height}`, 'aria-hidden': 'true' });
  const names = [];
  for (const [gu, [d, x, y]] of Object.entries(GU_SHAPES)) {
    const on = gu === value;
    const shape = svg('path', { d, class: on ? 'on' : '' });
    shape.addEventListener('click', () => onPick(gu));
    drawing.append(shape);
    const label = h('label', { class: `gu${on ? ' on' : ''}` },
      h('input', { type: 'radio', name: 'gu', value: gu, checked: on, onclick: () => onPick(gu) }), h('span', {}, on ? `${gu} ✓` : gu));
    label.style.left = `${(x / MAP.width) * 100}%`;
    label.style.top = `${((y - 4) / MAP.height) * 100}%`;
    names.push(label);
  }
  return h('div', { class: 'map-box', 'data-q': 'gu' },
    h('div', { class: 'map', role: 'radiogroup', 'aria-label': '구' }, drawing, names),
    h('p', { class: 'note' }, '지도 모양은 간단하게 그린 것이에요.'));
}
