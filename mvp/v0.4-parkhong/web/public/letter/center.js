// 주민센터(동 행정복지센터) 찾기. 사는 곳을 재지 않고, 구와 동을 직접 고른다. 고른 것은 저장하지 않는다.
import { h, icon } from '../ui/dom.js';
import { frame, listOf } from '../ui/parts.js';
import { say, textOf } from './api.js';
import { CENTERS, CHECKED, HOURS, SOURCE } from './centers.js';

export const mapLink = (address) => `https://map.kakao.com/?q=${encodeURIComponent(address)}`;

export function letterCenterScreen({ lang, place, gu, redraw }) {
  place.gu ??= Object.hasOwn(CENTERS, gu ?? '') ? gu : '';
  const select = (name, value, list, change) => h('label', { class: 'center-pick' }, h('b', {}, name),
    h('span', { class: `number${value ? ' on' : ''}` }, h('select', { name, 'aria-label': name, onchange: (event) => { change(event.target.value); redraw(); } },
      h('option', { value: '', selected: !value }, '고르기'), list.map((x) => h('option', { value: x, selected: x === value }, x))), icon('down')));
  const found = CENTERS[place.gu]?.find(([dong]) => dong === place.dong), hours = HOURS[place.gu]?.except.includes(place.dong) ? null : HOURS[place.gu];
  const [dong, address, phone] = found ?? [];
  return frame({ field: 'home', title: textOf(lang, 'center'), subtitle: lang !== 'ko' && textOf('ko', 'center') },
    h('div', { class: 'center-picks' }, select('구', place.gu, Object.keys(CENTERS), (v) => Object.assign(place, { gu: v, dong: '' })),
      place.gu && select('동', place.dong, CENTERS[place.gu].map(([name]) => name), (v) => { place.dong = v; })),
    found && [h('section', { class: 'box' }, h('h2', {}, `${dong} 행정복지센터`), address ? h('p', {}, address) : h('p', {}, '주소는 확인이 필요해요. 전화로 물어보세요.'),
      listOf([h('a', { class: 'row', href: `tel:${phone}` }, icon('phone'), h('span', { class: 'row-text' }, h('b', {}, phone), h('small', {}, '전화하기')), icon('next')),
        address && h('a', { class: 'row', href: mapLink(address), target: '_blank', rel: 'noopener noreferrer' }, icon('frame'), h('span', { class: 'row-text' }, h('b', {}, '지도에서 보기'), h('small', {}, '카카오맵이 새 창으로 열려요')), icon('next'))].filter(Boolean))),
    h('section', { class: 'box' }, h('h2', {}, '운영 시간'), hours ? [h('p', { class: 'bold' }, hours.text), h('a', { class: 'from', href: hours.url, target: '_blank', rel: 'noopener noreferrer' }, hours.from)]
      : h('p', {}, '공식 안내에서 확인하지 못했어요. 점심시간에는 민원을 받지 않을 수 있으니 가기 전에 전화로 물어보세요.'))],
    h('p', { class: 'note' }, h('a', { class: 'from', href: SOURCE.url, target: '_blank', rel: 'noopener noreferrer' }, SOURCE.name), ` · ${CHECKED} 확인. 바뀌었을 수 있으니 가기 전에 전화해 보세요.`));
}
