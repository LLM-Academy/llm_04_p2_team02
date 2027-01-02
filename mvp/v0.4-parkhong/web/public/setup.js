// 조건 고르기 화면의 내용. 화면마다 한 가지만 묻는다. (app/lib/ui/setup/setup_page.dart를 옮김)
import { GU_NAMES, NOW_NAMES, OUTSIDE } from './rules/answers.js';
import { MAX_AGE, MIN_AGE, ageOn, bornLines, changeBirth, daysIn, isWhole } from './rules/birth.js';
import { ageTip } from './rules/steps.js';
import { TRAIN_QUESTIONS, asksTrainingEarly } from './rules/training.js';
import { ageLine, ageStepper, checks, choices, guMap, pickCard, pickNumber, question } from './ui/controls.js';
import { h, icon } from './ui/dom.js';

const pairs = (names) => Object.entries(names);
const places = (except) => [...GU_NAMES.filter((gu) => gu !== except), OUTSIDE].map((name) => [name, name]);

// a: 고른 답, now: 지금 시각, change(할 일): 답을 바꾸고 화면을 다시 그림, touch(할 일): 답만 바꾸고 버튼만 고침, opened: 펼친 것들의 이름
export function contentOf(step, { a, now, change, touch, opened }) {
  const ask = (name, title, options, columns, hint) =>
    question(name, title, choices({ name, options, columns, value: a.pick[name], onPick: (value) => change(() => a.choose(name, value)) }), hint);
  const group = (key, ...cards) => h('div', { class: 'cards', 'data-q': key, role: 'group', 'aria-labelledby': 'title' }, cards);

  const screens = {
    me() {
      const line = ageLine(), tip = h('p', { class: 'tip', role: 'status' }), born = h('p', { class: 'born', role: 'status' });
      const show = () => {
        const { text, strong } = ageTip(a.age);
        tip.textContent = text;
        tip.classList.toggle('strong', strong);
        line.show(a.age);
        born.replaceChildren(...bornLines(a.age, a.birth, now).map(([year, when]) => h('span', {}, h('b', {}, year), ` ${when}`)));
      };
      show();
      // 숫자를 적는 동안 칸이 새로 만들어지지 않게 화면을 다시 그리지 않는다.
      const onChange = (age) => {
        touch(() => { a.age = age; });
        if (isWhole(a.birth) && ageOn(a.birth, now) !== age) { // 나이를 직접 바꾸면 생년월일과 어긋나므로 비운다
          a.birth = null;
          for (const select of birth.querySelectorAll('select')) select.value = '';
          for (const box of birth.querySelectorAll('.number')) box.classList.remove('on');
        }
        show();
      };
      const year = now.getFullYear(), range = (length, at) => Array.from({ length }, (_, i) => at(i));
      const part = (key, unit, label, values) => pickNumber({
        name: `birth-${key}`, unit, label, values, value: a.birth?.[key] ?? null,
        onPick: (value) => change(() => {
          a.birth = changeBirth(a.birth, key, value);
          if (!isWhole(a.birth)) return;
          const age = ageOn(a.birth, now);
          a.age = age >= MIN_AGE && age <= MAX_AGE ? age : null;
        }),
      });
      const birth = h('details', { class: 'card birth', open: opened.has('birth') || a.birth !== null, ontoggle: () => (birth.open ? opened.add('birth') : opened.delete('birth')) },
        h('summary', {}, h('span', { class: 'chip' }, '선택'), h('span', { class: 'card-text' }, h('b', {}, '생년월일로 만 나이 보기')), icon('down')),
        h('div', { class: 'card-more' },
          h('p', {}, '생년월일에 따라서 만 나이까지 정확하게 볼 수 있어요.'),
          h('div', { class: 'numbers three' },
            part('year', '년', '태어난 해', range(MAX_AGE - MIN_AGE + 1, (i) => year - MIN_AGE - i)),
            part('month', '월', '태어난 달', range(12, (i) => i + 1)),
            part('day', '일', '태어난 날', range(daysIn(a.birth?.year, a.birth?.month), (i) => i + 1))),
          isWhole(a.birth) && h('p', { class: 'born-age', role: 'status' }, `오늘 기준으로 만 ${ageOn(a.birth, now)}세예요.${a.age === null ? ` ${MIN_AGE}세부터 볼 수 있어요.` : ''}`),
          h('small', {}, '나이를 셈할 때만 쓰고 저장하지 않아요.')));
      return [ageStepper({ value: a.age, min: MIN_AGE, max: MAX_AGE, initial: 27, label: '만 나이', onChange }), born, birth, line.element, tip];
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
      // 교육 질문은 선택이라 접어 두고, 다음으로 넘어가는 데 필요하지 않다.
      const trainings = () => {
        const box = h('details', { class: 'card birth trainings', open: opened.has('trainings') || TRAIN_QUESTIONS.some(({ key }) => a.more[key]), ontoggle: () => (box.open ? opened.add('trainings') : opened.delete('trainings')) },
          h('summary', {}, h('span', { class: 'chip' }, '선택'), h('span', { class: 'card-text' }, h('b', {}, '듣고 있거나 들었던 교육'), h('small', {}, '고르면 신청해 볼 만한 교육만 보여드려요')), icon('down')),
          h('div', { class: 'card-more' }, TRAIN_QUESTIONS.map(({ key, title, hint, options }) =>
            question(key, title, checks({ name: key, options, picked: a.more[key] ?? new Set(), onPick: (value) => change(() => a.toggleMore(key, value, true)) }), hint)),
          h('small', {}, '이 답은 저장하지 않아요.')));
        return box;
      };
      return [group('job',
        card('work', { title: '직장에 다녀요', glyph: 'job', tint: 'lilac', more: place('workSame', 'workGu', `직장도 ${a.gu}에 있나요?`, '직장은 어디에 있나요?') }),
        card('self', { title: '가게를 해요', subtitle: '소상공인 · 자영업', glyph: 'store', tint: 'apricot', more: place('shopSame', 'shopGu', `가게도 ${a.gu}에 있나요?`, '가게는 어디에 있나요?') }),
        card('none', { title: '지금은 일하지 않아요', subtitle: '구직 중 · 학생 · 쉬는 중', glyph: 'clip', tint: 'mint', more: [ask('now', '지금은 어떤가요?', pairs(NOW_NAMES), 3), asksTrainingEarly(a) && trainings()] }))];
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
          title: '부모님을 모셔요', subtitle: '55세부터 볼 수 있는 지원이 있어요', glyph: 'senior', tint: 'rose',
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
