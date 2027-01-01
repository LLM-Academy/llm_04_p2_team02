// 장소 하나: 이름, 주소, 지도 두 가지로 보기. 주소를 모르면 이름으로 찾는다고 알린다.
import { MAPS } from '../rules/places.js';
import { h } from './dom.js';

export const mapButtons = (query, name) => h('div', { class: 'maps' }, MAPS.map(([app, link]) =>
  h('a', { class: 'pill-button', href: link(query), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${name} ${app}으로 보기 (새 창)`.replace('지도으로', '지도로') }, `${app}${app.endsWith('도') ? '로' : '으로'} 보기`)));

export const placeBox = ({ name, note, address, query, many }) => h('div', { class: 'spot' },
  h('b', {}, name), note && h('small', {}, note),
  address ? h('small', {}, address) : !many && h('small', {}, '주소는 확인하지 못해서 지도에서 이름으로 찾아요. 이름이 맞는지 보고 가세요.'),
  mapButtons(address || query, name));
