// 추천 결과: AI에게 물어볼지 먼저 묻고, 먼저 볼 지원 세 건과 이유를 보여준다. (app/lib/ui/review/review_page.dart를 옮김)
import { AI_WAIT_SECONDS } from './ai.js';
import { compareRows } from './compare.js';
import { SITUATIONS, ageBand, situationsOf } from './rules/review.js';
import { VERDICT } from './rules/support.js';
import { words } from './rules/words.js';
import { h, icon } from './ui/dom.js';
import { glyph, pickFrame, rowButton } from './ui/parts.js';

const big = (text, onPress) => h('button', { type: 'button', class: 'big', 'data-key': 'next', onclick: onPress }, text);
const plain = (text, onPress) => h('button', { type: 'button', class: 'plain', onclick: onPress }, text);
const dots = (items) => h('ul', { class: 'dots' }, items.map((text) => h('li', {}, words(text))));

// review: stage(ask 묻기 전, wait 기다리는 중, done 결과), shown(보여줄 추천), hasAi(AI의 답이 있는지), failed
// on: ask 물어보기, show 그냥 보기, swap AI와 규칙 바꿔 보기, pick 지원 고르기, home 메인화면 보기
export function reviewScreen({ a, r, review, on, go }) {
  const { stage, shown, hasAi, failed } = review, frame = { otter: true, back: '이전' };

  if (stage === 'ask') {
    const sent = (title, items) => h('section', { class: 'box sent' }, h('h2', {}, title), dots(items));
    return pickFrame({
      ...frame,
      title: '먼저 볼 지원을\nAI에게 물어볼까요?',
      subtitle: '찾은 지원 가운데 먼저 볼 3건과 이유를 AI가 골라요. 조건이 맞는지는 AI가 정하지 않아요.',
      bottom: [big('AI에게 물어보기', on.ask), plain('보내지 않고 그냥 보기', on.show)],
    },
    sent('보내는 것', [`나이대 (${ageBand(a)})`, `사는 구 (${a.gu})`, `고른 상황 (${situationsOf(a).map((key) => SITUATIONS[key][0]).join(', ')})`, '내 조건으로 찾은 지원 목록']),
    sent('보내지 않는 것', ['정확한 나이와 성별', '부모님과 아이의 나이', '한부모, 장애, 건강처럼 민감한 상황', '이름과 연락처']),
    h('p', { class: 'note' }, '구글의 AI(Gemini)로 보내요. 보낸 내용은 구글이 서비스를 고치는 데 쓸 수 있고, 사람이 읽을 수도 있어요.', a.has('preg') && ' 임신은 따로 보내지 않지만, 지원 목록을 보면 짐작할 수 있어요.'));
  }

  if (stage === 'wait') {
    return pickFrame({
      ...frame, title: 'AI가 먼저 볼 지원을\n고르고 있어요', subtitle: `길면 ${AI_WAIT_SECONDS}초쯤 걸려요.`,
      bottom: plain('기다리지 않고 보기', on.show),
    }, h('div', { class: 'spinner', 'aria-hidden': 'true' }));
  }

  if (!shown.first.length) {
    return pickFrame({ ...frame, title: '지금은 맞는\n지원이 없어요', subtitle: '상황이 바뀌면 조건을 바꿔 다시 볼 수 있어요.', bottom: big('메인화면 보기', on.home) });
  }

  // 규칙이 적은 이유에는 판정이 이미 들어 있어서, AI가 적은 이유일 때만 판정을 따로 보여준다.
  const card = ({ item: x, reason }, i) => h('li', { class: 'box first' }, rowButton({ key: x.id, field: x.field, onPress: () => on.open(x.id) },
    glyph(x.icon),
    h('span', { class: 'row-text' },
      h('b', {}, `${i + 1}. ${words(x.name)}`, x.who && h('em', {}, ` ${x.who}`)),
      h('small', {}, words(reason)),
      shown.byAi && h('span', { class: `mark-text ${x.verdict === 'ok' ? 'ok' : 'check'}` }, VERDICT[x.verdict].long)),
    icon('next')));
  let subtitle = '알려주신 내용을 보고 골랐어요.';
  if (shown.byAi) subtitle = 'AI가 먼저 볼 지원과 이유를 골랐어요. 공고를 꼭 확인하세요.';
  else if (failed) subtitle = 'AI가 답하지 못해서 알려주신 내용을 보고 골랐어요.';
  return pickFrame({ ...frame, title: '추천 혜택을\n모았어요', subtitle, bottom: big('지원 고르기', on.pick) },
    h('h2', { class: 'step-title' }, '먼저 볼 지원', h('small', {}, `${r.now.length}건 중 ${shown.first.length}건`)),
    h('ol', { class: 'firsts' }, shown.first.map(card)),
    hasAi && plain(shown.byAi ? 'AI 없이 고른 순서로 보기' : 'AI가 고른 순서로 보기', on.swap),
    shown.cautions.length > 0 && h('section', { class: 'box warn cautions' }, h('h2', {}, '조심할 것'), dots(shown.cautions), compareRows(shown.clashes, go)),
    shown.questions.length > 0 && [
      h('h2', { class: 'step-title' }, '먼저 확인할 것'),
      shown.questions.map(({ item, text, more }) => h('p', { class: 'ask-first' }, h('b', {}, item.short, more > 0 && h('small', {}, ` 외 ${more}가지`)), words(text))),
    ]);
}
