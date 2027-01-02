// 건강보험료를 적어 소득 구간을 어림하는 칸과, 보험료를 찾는 방법. 실제 건강보험 기록과 연결하지 않는다.
import { PREMIUM_TYPES, premiumOf, premiumSays, premiumType, setPremium } from './rules/premium.js';
import { comma } from './rules/util.js';
import { choices } from './ui/controls.js';
import { h, icon } from './ui/dom.js';

const NHIS = 'https://www.nhis.or.kr/';
const STEPS = [
  ['직장가입자', '급여명세서의 "건강보험" 칸을 보세요. 공단 누리집에서는 "직장보험료 개인별 조회"예요.'],
  ['지역가입자', '매달 오는 고지서를 보세요. 공단 누리집에서는 "보험료 고지납부현황"이에요.'],
  ['공단 앱', '앱 위쪽 검색창에서 "보험료"를 찾아보세요.'],
  ['전화', '국민건강보험공단 1577-1000에 물어볼 수 있어요.'],
];

export function premiumField({ a, now, change, touch, opened, used }) {
  const type = premiumType(a), line = h('div', { class: 'guess', role: 'status' });
  const show = () => {
    const says = premiumSays(a, now);
    line.replaceChildren(...(says ? [h('b', {}, says.title), h('p', {}, says.text)] : []));
  };
  show();
  const input = h('input', {
    type: 'text', inputmode: 'numeric', autocomplete: 'off', name: 'premium', placeholder: '예: 150,000', 'aria-label': '한 달 건강보험료(원)', value: premiumOf(a) ? comma(premiumOf(a)) : '',
    oninput: () => {
      touch(() => setPremium(a, input.value));
      // 가운데를 고치는 동안에는 커서가 튀지 않게 그대로 둔다.
      if (input.selectionStart === input.value.length) input.value = premiumOf(a) ? comma(premiumOf(a)) : '';
      show();
    },
  });
  const guide = h('details', { class: 'card birth', open: opened.has('premium-guide'), ontoggle: () => (guide.open ? opened.add('premium-guide') : opened.delete('premium-guide')) },
    h('summary', {}, h('span', { class: 'card-text' }, h('b', {}, '내 건강보험료 찾는 방법')), icon('down')),
    h('div', { class: 'card-more' },
      h('dl', { class: 'ways' }, STEPS.map(([name, text]) => h('div', {}, h('dt', {}, name), h('dd', {}, text)))),
      h('a', { class: 'open-link', href: NHIS, target: '_blank', rel: 'noopener' }, '국민건강보험공단 누리집 열기'),
      h('small', {}, '다녀와도 고르던 화면부터 이어서 할 수 있어요.')));
  return h('div', { class: 'premium' },
    choices({ name: 'premiumType', options: PREMIUM_TYPES, columns: 1, value: type ?? undefined, onPick: (next) => change(() => a.toggleMore('premiumType', next)) }),
    type !== null && type !== 'dep' && h('label', { class: 'won' }, h('span', {}, '한 달 건강보험료'), h('span', { class: 'won-box' }, input, '원'),
      h('small', {}, '내가 내는 금액만 적어요. 장기요양보험료는 빼요. 함께 사는 가족이 따로 내면 더해요. 맞벌이 부부는 적은 쪽을 절반만 더해요.')),
    line,
    guide,
    h('small', {}, `${used ? '산모·신생아 건강관리를 볼 때 참고로 써요.' : '지금 나온 지원의 결과는 바뀌지 않아요. 소득 구간을 알아보는 데만 쓰세요.'} 지원마다 세는 가족과 기준이 달라요. 적은 금액은 저장하거나 보내지 않아요.`));
}
