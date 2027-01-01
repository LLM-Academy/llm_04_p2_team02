// "고용24에서 불러오기"의 예시 화면. 실제로 연결하지 않고, 가상 인물의 정보로 자동으로 채워지는 모습만 보여준다.
// 아이디, 비밀번호, 주민등록번호를 적는 칸은 만들지 않는다. 예시로 채운 답은 저장하지 않는다.
import { Answers } from './rules/answers.js';
import { ageOn } from './rules/birth.js';
import { h, icon } from './ui/dom.js';
import { pickFrame, section } from './ui/parts.js';

const BIRTH = { year: 1999, month: 5, day: 3 };

// 고용24가 가지고 있을 법한 것만 채우고, 성별과 가족은 비워 직접 고르게 한다.
export const sampleAnswers = (today) => new Answers({
  sample: true, birth: BIRTH, age: ageOn(BIRTH, today),
  pick: { live: 'yes', gu: '북구', job: 'none', now: 'seek' },
  more: { study: new Set(['none']), past: new Set(['dole6']), trained: new Set(['card']) },
});

export const sampleBar = () => h('p', { class: 'sample-bar' }, '예시 화면 · 가상 인물이고, 고용24와 연결되지 않았어요');

export function sampleScreen({ today, fill, direct }) {
  const row = (name, value) => h('li', {}, h('span', { class: 'row' }, h('span', { class: 'row-name' }, name), h('span', { class: 'row-text' }, value), icon('check')));
  return pickFrame({
    title: '고용24에서\n불러오면 이런 모습이에요',
    subtitle: '가상 인물 민지의 정보로 보여주는 예시예요. 지금은 고용24와 연결되어 있지 않아요.',
    bottom: [
      h('button', { type: 'button', class: 'big', onclick: fill }, '예시 정보로 채워 보기'),
      h('button', { type: 'button', class: 'plain', onclick: direct }, '직접 입력하기')],
  },
  section('자동으로 채우는 것', h('ul', { class: 'rows' },
    row('나이', `만 ${ageOn(BIRTH, today)}세, ${BIRTH.year}년생`), row('사는 곳', '광주 북구'), row('하는 일', '구직 중'),
    row('들은 교육', '국민내일배움카드 교육'), row('받은 수당', '실업급여, 끝난 지 6개월 안 됨'))),
  section('직접 고르는 것', h('p', {}, '성별과 가족은 직접 골라요.')),
  h('p', { class: 'note' }, '실제로 연결되면 어떤 정보가 올지는 아직 정해지지 않았어요. 고용24 아이디와 비밀번호, 주민등록번호는 묻지 않아요.'));
}
