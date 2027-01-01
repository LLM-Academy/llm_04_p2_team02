// 조건 고르기의 차례. 어떤 화면이 나오고, 무엇을 꼭 답해야 하는지 정한다. (app/lib/domain/steps.dart를 옮김)
// 나이부터 가족까지가 필수 조건이고, 선택 사항(detail)과 추천 순서는 안 골라도 결과를 볼 수 있다.
import { NOW_NAMES } from './answers.js';
import { isWhole } from './birth.js';
import { detailNames } from './detail.js';
import { josa } from './util.js';

export const FLOW = ['start', 'me', 'sex', 'live', 'gu', 'job', 'family', 'detail', 'priority'];

// 위쪽 막대의 칸과, 칸마다 들어 있는 화면
export const SEGMENTS = [
  { name: '나', steps: ['me', 'sex'] },
  { name: '사는 곳', steps: ['live', 'gu'] },
  { name: '하는 일', steps: ['job'] },
  { name: '가족', steps: ['family'] },
  { name: '선택 사항', steps: ['detail', 'priority'], optional: true },
];

export const QUESTION_NAMES = {
  age: '나이', sex: '성별', live: '광주에 사는지', when: '이사하는 때', gu: '구', job: '하는 일', now: '지금 상황',
  workSame: '직장 위치', workGu: '직장이 있는 곳', shopSame: '가게 위치', shopGu: '가게가 있는 곳', family: '가족',
  parentSame: '부모님이 사는 곳', parentGu: '부모님이 사는 곳', kid: '막내가 태어난 달', nth: '몇째 아이인지', lived: '산 기간', weeks: '임신 주수',
};

const SINCE = ['곧 이사', '2주 안에 이사', '한 달 안에 이사', '3개월 안에 이사'];
const WHEN = { m1: '한 달 안', m3: '3개월 안', later: '3개월 뒤', unk: '때는 아직 모름' };
const SEX = { f: '여성', m: '남성', na: '비공개' };

const join = (...parts) => parts.filter(Boolean).join(', ');
const needed = (a, keys) => keys.filter((key) => key && a.pick[key] === undefined);

function familyValue(a) {
  if (!a.family.length) return '없음';
  const names = {
    parent: `부모님 (${a.pick.parentSame === 'yes' ? '같은 집' : a.pick.parentGu ?? '다른 곳'})`,
    kid: '아이', preg: '임신', wed: '예비 부부', multi: '다문화 가족',
  };
  return join(...a.family.map((who) => names[who]));
}

// 화면마다: 제목, 설명, 아직 답하지 않은 질문(missing), 고른 답을 적는 글(value)
export const STEPS = {
  start: {
    title: () => '내 상황을 고르면\n받을 수 있는 지원을\n모아 보여드려요',
    subtitle: '가입하지 않아도 돼요.\n이름과 연락처는 묻지 않아요.',
    button: () => '직접 입력하기',
    missing: () => [],
  },
  me: {
    label: '나이',
    title: () => '나이를\n알려 주세요',
    subtitle: '지원마다 나이 기준이 달라요.',
    missing: (a) => (a.age === null ? ['age'] : []),
    value: (a) => join(`만 ${a.age}세`, isWhole(a.birth) && `${a.birth.year}년생`),
  },
  sex: {
    label: '성별',
    title: () => '성별을\n알려 주세요',
    subtitle: '임신과 출산 지원을 물을 때 말을 맞추는 데만 써요.',
    missing: (a) => needed(a, ['sex']),
    value: (a) => SEX[a.pick.sex],
  },
  live: {
    label: '광주 거주',
    title: () => '지금 광주에 살고 있나요?',
    subtitle: '이사하기 전에도 미리 볼 수 있어요.',
    missing: (a) => needed(a, ['live', a.pick.live === 'no' && 'when']),
    value: (a) => (a.pick.live === 'yes' ? join('광주에 살아요', a.stage !== null && SINCE[a.stage]) : join('이사 예정', WHEN[a.pick.when])),
  },
  gu: {
    label: '구',
    title: (a) => (a.stage === 0 ? '어느 구로\n이사하나요?' : '어느 구에\n살고 있나요?'),
    subtitle: '구마다 다른 지원이 있어요.',
    button: (a) => (a.gu ? `${josa(a.gu, '으로', '로')} 고르기` : '다음'),
    missing: (a) => needed(a, ['gu']),
    value: (a) => a.gu,
  },
  job: {
    label: '하는 일',
    title: () => '지금 하는 일은\n무엇인가요?',
    subtitle: '일하는 곳에 따라 되는 지원도 있어요.',
    missing: (a) => {
      const { job, workSame, shopSame } = a.pick;
      const more = { work: ['workSame', workSame === 'no' && 'workGu'], self: ['shopSame', shopSame === 'no' && 'shopGu'], none: ['now'] };
      return needed(a, ['job', ...(more[job] ?? [])]);
    },
    value: (a) => {
      if (a.pick.job === 'none') return NOW_NAMES[a.pick.now];
      return a.pick.job === 'work' ? join('직장인', a.workplace && `직장은 ${a.workplace}`) : join('소상공인', a.workplace && `가게는 ${a.workplace}`);
    },
  },
  family: {
    label: '가족',
    title: () => '함께 챙길\n가족이 있나요?',
    subtitle: '해당하는 것을 모두 골라 주세요.',
    missing: (a) => [
      ...(!a.family.length && !a.noFamily ? ['family'] : []),
      ...(a.has('parent') ? needed(a, ['parentSame', a.pick.parentSame === 'no' && 'parentGu']) : []),
      ...(a.has('kid') ? [...(a.kidKnown ? [] : ['kid']), ...needed(a, ['nth', a.stage === null && 'lived'])] : []),
      ...(a.has('preg') && a.gu === '서구' ? needed(a, ['weeks']) : []),
    ],
    value: familyValue,
  },
  detail: {
    label: '선택 사항',
    title: () => '선택 사항도\n골라 볼까요?',
    subtitle: '선택 사항을 고르면 좀 더 자세하게 알 수 있습니다. 바로 보고 싶으면 건너뛰어도 돼요.',
    button: (a) => (detailNames(a).length ? '다음' : '건너뛰고 바로 보기'),
    missing: () => [], // 아무것도 안 골라도 된다
    value: (a) => detailNames(a).join(', ') || '안 골랐어요. 고르면 더 자세해져요',
  },
  priority: {
    label: '추천 순서',
    title: () => '이 순서로\n보여드릴게요',
    subtitle: '중요한 것을 누르면 메인화면에서 더 크게 보여요.',
    button: () => '추천 혜택 보기',
    missing: () => [], // 누르지 않아도 된다
  },
};

// 아직 답하지 않은 첫 화면. 모두 답했으면 null.
export const firstMissing = (a) => FLOW.find((step) => STEPS[step].missing(a).length > 0) ?? null;

// 나이 아래의 설명. strong이면 눈에 띄는 색으로 보여준다.
export function ageTip(age) {
  if (age === null) return { text: '숫자를 누르면 바로 적을 수 있어요.', strong: false };
  if (age < 19) return { text: '청년 지원은 대부분 19세부터예요. 지금 되는 것을 보여드려요.', strong: false };
  if (age < 35) return { text: '청년 지원 나이에 모두 들어가요.', strong: false };
  if (age < 39) return { text: '34세까지인 지원은 제외하고, 39세까지인 지원을 보여드려요.', strong: false };
  if (age === 39) return { text: '39세도 되는지 애매한 지원이 있어요. 무엇을 물어보면 되는지 알려드려요.', strong: true };
  return { text: '청년 지원은 대부분 39세까지예요. 나이와 상관없는 지원을 보여드려요.', strong: false };
}
