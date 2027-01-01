// 신청해 볼 만한 교육 화면. 지금 듣거나 들었던 교육으로 거른 결과(rules/courses.js)를 보여주기만 한다.
import { coursesOf } from './rules/courses.js';
import { VERDICT } from './rules/support.js';
import { asksTrainingEarly } from './rules/training.js';
import { words } from './rules/words.js';
import { h, icon } from './ui/dom.js';
import { frame, glyph, listOf, marks, rowButton, section } from './ui/parts.js';

// 교육과 이어진 지원의 화면에서도 이 목록으로 갈 수 있다.
export const hasCourses = (x) => ['a20', 'a21', 'a22'].includes(x.id);

export function coursesRow(r, go) {
  const { fit } = coursesOf(r);
  return listOf([rowButton({ key: 'courses', field: 'job', onPress: () => go({ step: 'courses' }) },
    glyph('cap'),
    h('span', { class: 'row-text' }, h('b', {}, '신청해 볼 만한 교육'), h('small', {}, '듣고 있거나 들었던 교육에 맞춰 골라요')),
    h('span', { class: 'mark-text check' }, `${fit.length}개`), icon('next'))]);
}

const courseBox = (c, go) => h('section', { class: 'box course', 'data-course': c.id },
  h('p', { class: 'course-top' }, h('span', { class: `chip${c.mark || c.verdict === 'check' ? ' check' : ''}` }, { 예정: '아직 열리지 않았어요', '접수 확인': '접수 중인지 확인 필요' }[c.mark] ?? VERDICT[c.verdict].long), h('small', {}, c.kind)),
  h('h2', {}, words(c.name)),
  h('p', {}, words(c.get)), h('p', { class: 'course-when' }, words(c.when)),
  c.yes.length > 0 && [h('h3', {}, '맞는 조건'), marks(c.yes, true)],
  c.ask.length > 0 && [h('h3', {}, '확인할 것'), marks(c.ask, false)],
  c.item
    ? h('button', { type: 'button', class: 'open', 'data-key': `course ${c.id}`, onclick: () => go({ step: 'item', id: c.item }) }, '지원 자세히 보기', icon('next'))
    : h('a', { class: 'open', href: c.url, target: '_blank', rel: 'noopener noreferrer' }, '고용24 안내 열기', h('span', { class: 'hidden' }, ' (새 창)'), icon('next')));

export function coursesScreen({ a, r, go, edit }) {
  const { fit, hard } = coursesOf(r), told = Boolean(a.more.train?.size || a.more.trained?.size);
  const step = asksTrainingEarly(a) && !a.sample ? 'job' : 'detail';
  return frame({
    field: 'job', title: `신청해 볼 만한 교육 ${fit.length}개`,
    subtitle: told ? '고른 교육에 맞춰 걸렀어요. 과정마다 모집 조건이 다를 수 있어요.' : '듣고 있거나 들었던 교육을 고르면 더 정확하게 걸러요.',
    bottom: h('button', { type: 'button', class: 'big', onclick: () => edit(step, '교육 목록') }, told ? '들은 교육 바꾸기' : '들은 교육 고르기'),
  },
  fit.map((c) => courseBox(c, go)),
  hard.length > 0 && section('지금은 어려워 보여요', h('ul', { class: 'dots' }, hard.map((c) => h('li', {}, h('b', {}, c.name), ' ', words(c.hard))))),
  h('p', { class: 'note' }, '대학이나 지자체가 따로 여는 교육은 아직 들어 있지 않아요. 최종 자격은 담당 기관이 정합니다.'));
}
