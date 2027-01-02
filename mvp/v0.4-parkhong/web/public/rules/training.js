// 받고 있거나 받았던 교육, 수당에 따른 제한. 공식 안내에서 확인한 것만 적는다.
// 2027-01-01 확인:
//   20번 국민내일배움카드: 고용24 "지원 제외 대상"(https://www.work24.go.kr/hr/h/a/1100/selectIssuGudn.do),
//        비슷한 과정을 다시 듣지 못하는 것은 국민내일배움카드 운영규정(고용노동부고시 제2026-39호) 제8조 제6항
//   21번 국민취업지원제도: 고용24 "참여할 수 없는 대상"(https://www.work24.go.kr/ua/z/z/1300/selectEmssRqutIntro.do?intro=1)
// 답의 모양은 "몇 가지 더"(more.js)와 같고, 저장하거나 보내지 않는다.
import { NONE } from './more.js';

const CARD = 20, JOB_PLAN = 21;

export const STUDY = {
  univ: '대학·대학원에 다녀요 (졸업까지 2년 이상 남음)',
  soon: '대학·대학원에 다녀요 (졸업까지 2년 안 남음)',
  last: '대학·대학원 마지막 학기예요',
  leave: '휴학 중이에요',
  exam: '진학이나 전문자격증을 준비하며 학원에 다녀요',
};

export const PAST = {
  doleNow: '실업급여를 받고 있어요',
  dole6: '실업급여가 끝난 지 6개월이 안 됐어요',
  payNow: '구직활동수당을 받고 있어요',
  pay6: '구직활동수당이 끝난 지 6개월이 안 됐어요',
  workNow: '나라·지자체 일자리사업에 참여하고 있어요',
  work6: '나라·지자체 일자리사업이 끝난 지 6개월이 안 됐어요',
};

// 교육의 종류. 돈을 어디서 내는지에 따라 다음에 들을 수 있는 교육이 달라져서 나눈다.
const KINDS = {
  knda: 'K-뉴딜 아카데미 (대기업이 하는 교육)',
  kdt: 'K-디지털 트레이닝 (국비 부트캠프)',
  card: '국민내일배움카드로 듣는 다른 과정',
  other: '그 밖에 나라나 지자체가 돈을 내는 교육',
  self: '내 돈이나 회사, 민간이 돈을 내는 교육',
  unsure: '어떤 교육인지 잘 모르겠어요',
};

// 지금 듣는 교육(train)과 들었던 교육(trained)
export const TRAIN_QUESTIONS = [
  { key: 'train', kind: 'more', many: true, title: '지금 듣고 있는 교육이 있나요?', hint: '모두 골라 주세요', options: [...Object.entries(KINDS), [NONE, '듣고 있는 교육이 없어요']] },
  {
    key: 'trained', kind: 'more', many: true, title: '들었던 교육이 있나요?', hint: '모두 골라 주세요. 중간에 그만둔 것도 넣어요',
    options: [...Object.entries({ ...KINDS, card: '국민내일배움카드로 들은 다른 과정' }).flatMap(([key, text]) => (key === 'knda' ? [[key, text], ['knda2', '올해 시작한 K-뉴딜 아카데미가 2번이에요']] : [[key, text]])), [NONE, '들었던 교육이 없어요']],
  },
];

// 지금 일하지 않는 사람에게는 "지금 하는 일" 화면에서 바로 묻고, 선택 사항에서 다시 묻지 않는다.
export const asksTrainingEarly = (a) => a.pick.job === 'none' && a.pick.now !== undefined;

// 지원마다 물어볼 칸. 그 지원이 없는 사람에게는 묻지 않는다.
const ASKED = {
  [CARD]: { study: ['univ', 'soon', 'last', 'leave'] },
  [JOB_PLAN]: { study: ['univ', 'soon', 'last', 'leave', 'exam'], past: ['doleNow', 'dole6', 'payNow', 'pay6', 'workNow', 'work6'] },
};

// 이 지원들을 가진 사람에게 보여줄 칸: [값, 글]. 물을 것이 없으면 빈 목록.
export function trainingOptions(key, ids) {
  const used = new Set(ids.flatMap((id) => ASKED[id]?.[key] ?? []));
  const names = Object.entries({ study: STUDY, past: PAST }[key]).filter(([value]) => used.has(value));
  return names.length ? [...names, [NONE, '해당하는 것이 없어요']] : [];
}

const RULES = {
  [CARD](has, { yes, ask }) {
    let hard = '';
    if (has('univ')) hard = '졸업까지 2년 이상 남은 대학생과 대학원생은 제외돼요.';
    else if (has('now:other')) hard = '다른 부처나 지자체에서 교육·훈련비를 받는 동안은 어려워요.';
    // 졸업까지 얼마나 남았는지 답했으면 다시 확인하라고 하지 않는다.
    if (has('soon', 'last')) ask = ask.filter((t) => t !== '졸업까지 2년 넘게 남은 대학생은 제외됩니다.');
    if (has('now:card', 'now:kdt', 'did:card', 'did:kdt')) ask = [...ask, '이미 들은 교육과 비슷한 과정은 다시 신청할 수 없습니다. 듣고 싶은 과정이 다른 것인지 확인하세요.'];
    return { yes, ask, hard };
  },
  [JOB_PLAN](has, { yes, ask }) {
    let hard = '';
    if (has('univ', 'soon')) hard = '학교에 다니는 동안은 어려워요. 졸업 예정자가 되면 다시 확인해 보세요.';
    else if (has('exam')) hard = '진학이나 전문자격증을 준비하며 학원에 다니는 동안은 어려워요.';
    else if (has('doleNow')) hard = '실업급여를 받는 동안은 어려워요. 끝난 뒤에 다시 확인해 보세요.';
    else if (has('payNow')) hard = '구직활동수당을 받는 동안은 어려워요. 끝난 뒤에 다시 확인해 보세요.';
    else if (has('workNow')) hard = '나라나 지자체 일자리사업에 참여하는 동안은 어려워요. 끝난 뒤에 다시 확인해 보세요.';
    if (has('last')) {
      yes = [...yes, '졸업 예정자입니다.'];
      ask = ask.filter((t) => t !== '학생도 받을 수 있는지 공고에서 확인하세요.');
    }
    const recent = [has('dole6') && '실업급여', has('pay6') && '구직활동수당', has('work6') && '일자리사업'].filter(Boolean);
    if (recent.length) {
      ask = [...ask, `${recent.join(', ')} 종료 후 6개월이 지나지 않으면 Ⅰ유형은 어렵습니다. Ⅱ유형으로 되는지 고용센터에 확인하세요.${has('work6') ? ' 일부 일자리사업은 끝나면 바로 참여할 수 있습니다.' : ''}`];
    }
    return { yes, ask, hard };
  },
};

// 답을 지원 하나의 맞는 조건과 확인할 것에 반영한다. hard가 비어 있지 않으면 어려운 이유다.
export function applyTraining(s, more, { yes, ask }) {
  const named = (key, as) => [...(more[key] ?? [])].map((value) => `${as}:${value}`);
  const picked = new Set([...(more.study ?? []), ...(more.past ?? []), ...named('train', 'now'), ...named('trained', 'did')]);
  return RULES[s.id] && picked.size ? RULES[s.id]((...values) => values.some((v) => picked.has(v)), { yes, ask }) : { yes, ask, hard: '' };
}
