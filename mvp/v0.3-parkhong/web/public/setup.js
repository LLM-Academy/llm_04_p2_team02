// 조건 고르기 화면의 내용. 화면마다 한 가지만 묻는다. (app/lib/ui/setup/setup_page.dart를 옮김)
import { GU_NAMES, NOW_NAMES, OUTSIDE } from './rules/answers.js';
import { ageTip } from './rules/steps.js';
import { ageLine, ageStepper, choices, guMap, pickCard, pickNumber, question } from './ui/controls.js';
import { h } from './ui/dom.js';

const pairs = (names) => Object.entries(names);
const places = (except) => [...GU_NAMES.filter((gu) => gu !== except), OUTSIDE].map((name) => [name, name]);

// a: 고른 답, now: 지금 시각, change(할 일): 답을 바꾸고 화면을 다시 그림, touch(할 일): 답만 바꾸고 버튼만 고침
export function contentOf(step, { a, now, change, touch }) {
  const ask = (name, title, options, columns, hint) =>
    question(name, title, choices({ name, options, columns, value: a.pick[name], onPick: (value) => change(() => a.choose(name, value)) }), hint);
  const group = (key, ...cards) => h('div', { class: 'cards', 'data-q': key, role: 'group', 'aria-labelledby': 'title' }, cards);

  const screens = {
    me() {
      const line = ageLine(), tip = h('p', { class: 'tip', role: 'status' });
      const show = () => {
        const { text, strong } = ageTip(a.age);
        tip.textContent = text;
        tip.classList.toggle('strong', strong);
        line.show(a.age);
      };
      show();
      // 숫자를 적는 동안 칸이 새로 만들어지지 않게 화면을 다시 그리지 않는다.
      const onChange = (age) => {
        touch(() => { a.age = age; });
        show();
      };
      return [ageStepper({ value: a.age, min: 15, max: 99, initial: 27, label: '만 나이', onChange }), line.element, tip];
    },

    sex: () => [h('div', { class: 'cards', 'data-q': 'sex', role: 'group', 'aria-labelledby': 'title' },
      choices({ name: 'sex', options: [['f', '여성'], ['m', '남성'], ['na', '비공개']], columns: 1, value: a.pick.sex, onPick: (value) => change(() => a.choose('sex', value)) }))],

    live() {
      const card = (value, options) => pickCard({ name: 'live', value, on: a.pick.live === value, onPick: () => change(() => a.choose('live', value)), ...options });
      const since = choices({
        name: 'since', columns: 2, wideFirst: true, value: a.pick.since,
        options: [['no', '아니요, 계속 살고 있어요'], ['0', '곧 이사해요'], ['1', '2주 안에 했어요'], ['2', '한 달 안에 했어요'], ['3', '3개월 안에 했어요']],
        // 안 고르고 넘어가면 "계속 살고 있어요"와 같게 본다. 다시 누르면 풀린다.
        onPick: (value) => change(() => (a.pick.since === value ? a.clear('since') : a.choose('since', value))),
      });
      return [group('live',
        card('yes', { title: '광주에 살아요', glyph: 'home', tint: 'sky', more: [question('since', '최근이나 곧 이사하나요?', since)] }),
        card('no', {
          title: '아직 다른 지역에 살아요', subtitle: '광주로 이사할 거예요', glyph: 'key', tint: 'sky',
          more: [ask('when', '언제 이사하나요?', [['m1', '한 달 안'], ['m3', '3개월 안'], ['later', '3개월 뒤'], ['unk', '아직 몰라요']], 2)],
        }))];
    },

    gu: () => [guMap({ value: a.gu, onPick: (gu) => change(() => a.choose('gu', gu)) })],

    job() {
      const card = (value, options) => pickCard({ name: 'job', value, on: a.pick.job === value, onPick: () => change(() => a.choose('job', value)), ...options });
      const place = (same, where, title, whereTitle) => [
        ask(same, title, [['yes', '네'], ['no', '다른 곳이에요']], 2),
        ...(a.pick[same] === 'no' ? [ask(where, whereTitle, places(a.gu), 3)] : []),
      ];
      return [group('job',
        card('work', { title: '직장에 다녀요', glyph: 'job', tint: 'lilac', more: place('workSame', 'workGu', `직장도 ${a.gu}에 있나요?`, '직장은 어디에 있나요?') }),
        card('self', { title: '가게를 해요', subtitle: '소상공인 · 자영업', glyph: 'store', tint: 'apricot', more: place('shopSame', 'shopGu', `가게도 ${a.gu}에 있나요?`, '가게는 어디에 있나요?') }),
        card('none', { title: '지금은 일하지 않아요', subtitle: '구직 중 · 학생 · 쉬는 중', glyph: 'clip', tint: 'mint', more: [ask('now', '지금은 어떤가요?', pairs(NOW_NAMES), 3)] }))];
    },

    family() {
      const card = (who, options) => pickCard({ name: 'family', value: who, many: true, on: a.has(who), onPick: (on) => change(() => a.toggleFamily(who, on)), ...options });
      const year = now.getFullYear(), month = now.getMonth() + 1;
      const range = (length, at) => Array.from({ length }, (_, i) => at(i));
      const born = h('div', { class: 'numbers' },
        pickNumber({
          name: 'kidYear', unit: '년', label: '막내가 태어난 해', values: range(19, (i) => year - i), value: a.kidYear,
          onPick: (value) => change(() => {
            a.kidYear = value;
            if (value === year && a.kidMonth > month) a.kidMonth = null; // 아직 오지 않은 달
          }),
        }),
        pickNumber({
          name: 'kidMonth', unit: '월', label: '막내가 태어난 달', values: range(a.kidYear === year ? month : 12, (i) => i + 1), value: a.kidMonth,
          onPick: (value) => change(() => { a.kidMonth = value; }),
        }));
      return [group('family',
        card('parent', {
          title: '부모님을 모셔요', subtitle: '65세 이상', glyph: 'senior', tint: 'rose',
          more: [
            ask('parentSame', '부모님은 어디에 사세요?', [['yes', '나와 같은 집'], ['no', '다른 곳']], 2),
            ...(a.pick.parentSame === 'no' ? [ask('parentGu', '부모님이 사는 곳', places(), 3)] : []),
          ],
        }),
        card('kid', {
          title: '아이를 키워요', glyph: 'baby', tint: 'pink',
          more: [
            question('kid', '막내가 태어난 달', born),
            ask('nth', '몇째 아이인가요?', [['1', '첫째'], ['2', '둘째'], ['3', '셋째 이상']], 3),
            ...(a.stage === null ? [ask('lived', `${a.gu}에 산 기간`, [['lt6', '6개월 안 됨'], ['ge6', '6개월 넘음']], 2)] : []),
          ],
        }),
        card('preg', {
          title: a.pick.sex === 'm' ? '배우자가 임신 중이에요' : '임신 중이에요', glyph: 'care', tint: 'coral',
          more: a.gu === '서구' ? [ask('weeks', '임신 주수', [['lt16', '16주 안 됨'], ['ge16', '16주 넘음']], 2, '서구는 16주부터 받는 것이 있어요')] : [],
        }),
        card('wed', { title: '예비 부부예요', glyph: 'ring', tint: 'lilac' }),
        card('multi', { title: '다문화 가족이에요', subtitle: '이 답은 저장하지 않아요', glyph: 'people', tint: 'aqua' }),
        pickCard({ name: 'family', value: 'none', title: '해당하는 가족이 없어요', many: true, on: a.noFamily, onPick: (on) => change(() => a.setNoFamily(on)) }))];
    },
  };
  return screens[step]();
}
