// 장소 하나: 이름, 주소, 지도 두 가지로 보기. 주소를 모르면 이름으로 찾는다고 알린다.
import { MAPS } from '../rules/places.js';
import { h, icon } from './dom.js';

// 카카오맵은 공식 로고 파일을 고치지 않고 쓴다. 규정: 높이 23px 이상, 둘레에 높이의 반만큼 빈자리, 로고의 이름을 글자로 바꾸지 않기.
// 네이버지도는 쓸 수 있는 공식 로고를 확인하지 못해, 어느 회사의 것도 아닌 위치 표시를 쓴다.
const label = (app) => (app === '카카오맵'
  ? [h('img', { src: '/brand/kakaomap_horizontal_ko.png', alt: '카카오맵', width: 1434, height: 504 }), ' 보기']
  : [icon('pin'), `${app} 보기`]);

export const mapButtons = (query, name) => h('div', { class: 'maps' }, MAPS.map(([app, link]) =>
  h('a', { class: 'pill-button', href: link(query), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${name} ${app} 보기 (새 창)` }, label(app))));

export const placeBox = ({ name, note, address, query, many }) => h('div', { class: 'spot' },
  h('b', {}, name), note && h('small', {}, note),
  address ? h('small', {}, address) : !many && h('small', {}, '주소는 확인하지 못해서 지도에서 이름으로 찾아요. 이름이 맞는지 보고 가세요.'),
  mapButtons(address || query, name));
