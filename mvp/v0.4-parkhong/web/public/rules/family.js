// 선택 사항의 한부모, 12세 이하 아이 수, 혼인신고 시기와, 이미 받은 답(막내가 몇째인지, 부모님 나이)으로
// 지원 내용을 더 자세히 보여준다. 공식 안내에서 확인한 것만 적는다. (2027-01-01 확인)
// 세 답은 저장하거나 보내지 않는다. 자세한 내용(facts)도 AI에 보내지 않도록 "받는 것"(get)과 따로 둔다.
import { groupsOf } from './extra.js';
import { premiumFact } from './premium.js';
import { Support } from './support.js';

const FROM = {
  loan: ['경기주거복지포털 버팀목 대출 안내', 'https://housing.gg.go.kr/html/24204.do'], // 주택도시기금 누리집이 열리지 않아 이곳에서 확인
  wedLoan: ['경기주거복지포털 신혼부부 대출 안내', 'https://housing.gg.go.kr/html/24205.do'],
  care: ['성평등가족부 2026년 안내', 'https://www.mogef.go.kr/sp/fam/sp_fam_f005.do'],
  plan: ['고용24', 'https://www.work24.go.kr/ua/z/z/1300/selectEmssRqutIntro.do?intro=1'],
  birth: ['보건복지부 2025년 표', 'https://mohw.go.kr/menu.es?mid=a10711020100'],
  interest: ['광주아이키움', 'https://www.xn--hc0by27bu6atul3dc6t.kr/dolbom/rentSubsidy'],
  guarantee: ['주택도시보증공사', 'https://www.khug.or.kr/jeonse/web/s05/s050601.jsp'],
  mind: ['보건복지부', 'https://www.mohw.go.kr/menu.es?mid=a10706040800'],
};

// 혼인신고 시기. 지원금은 2027년 신고부터, 세액공제는 2026년 신고까지, 신혼부부 대출은 7년 이내라서 나눈다.
const WEDDED = {
  soon: '아직 안 했고, 3개월 안에 할 예정이에요',
  later: '아직 안 했고, 3개월보다 뒤에 할 예정이에요',
  new: '2027년 1월 1일 이후에 했어요',
  tax: '2024~2026년에 했어요',
  mid: '2024년 전에 했고, 7년이 안 됐어요',
  over: '7년이 넘었어요',
};
const WITHIN7 = ['new', 'tax', 'mid'];

// 물어볼 칸. 예비 부부라고 골랐으면 앞으로 할 시기만, 결혼·신혼을 고르지 않았으면 빈 목록.
export function weddedOptions(a, today) {
  if (!groupsOf(a).has('marry')) return [];
  return Object.entries(WEDDED).filter(([key]) => (a.has('wed') ? ['soon', 'later'].includes(key) : key !== 'new' || today.getFullYear() >= 2027));
}

const one = (set) => [...(set ?? [])][0];

// 지금 조건에서 쓰이는 답만 읽는다.
function readOf(a, more, today) {
  const kid = a.has('kid'), nth = kid ? Number(a.pick.nth ?? 0) : 0;
  const wedded = one(more.wedded);
  return {
    nth, // 막내가 몇째인지 = 아이 수. 3은 셋 이상, 0은 모름
    single: kid && one(more.single) === 'yes',
    young: nth >= 2 && one(more.young) === '2', // 12세 이하가 2명 이상
    wedded: weddedOptions(a, today).some(([key]) => key === wedded) ? wedded : null,
  };
}

// 혼인신고한 지 7년이 안 됐는지. 답하지 않았으면 null.
export function newlyWed(a, more, today) {
  const { wedded } = readOf(a, more, today);
  return wedded && WITHIN7.includes(wedded);
}

const KIDS = ['', '1명', '2명', '3명 이상'];
const RATE = ['', '0.3', '0.5', '0.7'];
const kidRate = (nth) => `아이가 ${KIDS[nth]}이면 금리를 연 ${RATE[nth]}%p 낮춰 주는 우대가 있어요. 아이 1명마다 4년, 최대 12년까지예요.`;

// 국민취업지원제도 Ⅰ유형: 같은 가구의 18세 이하나 70세 이상 1명마다 월 10만 원, 최대 40만 원
function planFact(a, { young }, today) {
  const kid = a.has('kid') && a.kidKnown && (today.getFullYear() - a.kidYear) * 12 + today.getMonth() + 1 - a.kidMonth < 19 * 12;
  const parent = a.has('parent') && a.pick.parentSame === 'yes' && a.parentAge >= 70;
  const count = (kid ? (young ? 2 : 1) : 0) + (parent ? 1 : 0);
  if (!count) return null;
  const who = [kid && '18세 이하 아이', parent && '70세 이상 부모님'].filter(Boolean).join('와 ');
  return `Ⅰ유형은 같은 가구의 ${who} 1명마다 월 10만 원을 더해요(최대 40만 원). ${count}명이면 월 ${60 + 10 * count}만 원이에요. 더 있으면 늘어날 수 있어요.`;
}

// 지원마다 더할 것: { yes, drop(없앨 확인 문장), cut(확인 문장에서 뺄 말), ask, hard, facts, amount }
const RULES = {
  a2: ({ single, nth }) => ({
    facts: [
      single && ['한부모이고 부부합산 연소득이 5천만 원 이하이면 금리를 연 1.0%p 낮춰 주는 우대가 있어요. 자녀 수 우대와 함께 적용되지는 않아요.', FROM.loan],
      !single && nth && [kidRate(nth), FROM.loan],
    ],
  }),
  a6: ({ wedded }, { a }) => ({
    yes: [WITHIN7.includes(wedded) && '혼인신고한 지 7년이 안 됐습니다.'],
    facts: [WITHIN7.includes(wedded) && a.age > 39 && ['혼인신고한 지 7년 이내이면 나이와 상관없이 낸 보증료 전액을 지원해요. 최대 40만 원이에요.', FROM.guarantee]],
  }),
  a21: (u, { a, today }) => {
    const text = planFact(a, u, today);
    return { facts: [text && [text, FROM.plan]] };
  },
  b5: ({ single }, { a }) => (single && a.gu === '광산구' ? { yes: ['한부모 가정입니다.'], drop: (t) => t.startsWith('맞벌이, 다자녀, 한부모') } : {}),
  b8: ({ single, young }) => ({
    facts: [
      single && ['한부모 가정은 정부 지원 시간이 연 1,080시간이에요(기본 960시간). 중위소득 75% 이하이면 이용요금의 5%를 더 지원해요.', FROM.care],
      young && ['12세 이하 아이가 2명 이상이면 본인부담금의 10%를 더 지원해요.', FROM.care],
    ],
  }),
  b14: ({ nth }, { a, today }) => ({
    ...(nth && { amount: `표준 ${nth === 1 ? 10 : 15}일 방문` }),
    facts: [nth && [nth === 1 ? '첫째는 표준 10일이고, 5일이나 15일로도 고를 수 있어요. 쌍둥이는 더 길어요.' : '둘째부터는 표준 15일이고, 10일이나 20일로도 고를 수 있어요. 쌍둥이는 더 길 수 있어요.', FROM.birth], premiumFact(a, today)],
  }),
  x163: ({ wedded }) => {
    if (wedded === 'new') return { yes: ['2027년 1월 1일 이후에 혼인신고했습니다.'], drop: (t) => t.startsWith('대상:') };
    return { hard: ['tax', 'mid', 'over'].includes(wedded) ? '2027년 1월 1일 이후에 혼인신고한 사람을 위한 지원이에요.' : '' };
  },
  x164: ({ wedded }, { today }) => {
    if (wedded === 'tax') return { yes: ['2024~2026년에 혼인신고했습니다.'], drop: (t) => t.startsWith('대상:') };
    const late = wedded === 'new' || (['soon', 'later'].includes(wedded) && today.getFullYear() >= 2027);
    return { hard: late || ['mid', 'over'].includes(wedded) ? '2024~2026년에 혼인신고한 사람을 위한 공제예요.' : '' };
  },
  x165: (u) => {
    const r = loanWedded(u, ', 혼인 7년 이내 또는 3개월 안에 결혼 예정');
    return { ...r, facts: [u.nth && [kidRate(u.nth), FROM.wedLoan]] };
  },
  x166: (u) => loanWedded(u, ', 혼인 7년 이내(예정 포함)', true),
  x167: (u) => {
    const r = loanWedded(u, ', 혼인신고 7년차 이내 또는 3개월 안에 혼인 예정');
    return { ...r, facts: [u.nth && [u.nth === 1 ? '아이가 1명이면 지원 이율이 0.7%이고, 6년까지예요.' : '아이가 2명 이상이면 지원 이율이 1.0%이고, 최대 8년까지예요.', FROM.interest]] };
  },
  x220: ({ single }) => ({ facts: [single && ['법정 한부모가족은 본인부담이 0%예요. 한부모가족증명서가 있는지 확인하세요.', FROM.mind]] }),
};

// 신혼부부 대출과 이자 지원의 혼인 기간. anyPlan은 몇 달 뒤든 결혼할 예정이면 되는지.
function loanWedded({ wedded }, cut, anyPlan = false) {
  if (!wedded) return {};
  if (wedded === 'over') return { hard: '혼인신고한 지 7년 이내인 부부를 위한 지원이에요.' };
  if (WITHIN7.includes(wedded)) return { cut, yes: ['혼인신고한 지 7년이 안 됐습니다.'] };
  if (wedded === 'soon' || anyPlan) return { cut, yes: [wedded === 'soon' ? '3개월 안에 결혼할 예정입니다.' : '결혼할 예정입니다.'] };
  return { cut, ask: ['결혼 예정일이 3개월 안으로 다가온 뒤에 신청할 수 있습니다.'] };
}

// 지원 목록에 답을 반영한다. 바뀔 것이 없는 지원은 그대로 둔다.
export function applyFamily(supports, a, more, today) {
  const u = readOf(a, more, today);
  return supports.map((x) => {
    const rule = RULES[x.id];
    if (!rule) return x;
    const { yes = [], drop = () => false, cut = '', ask = [], hard = '', facts = [], amount = x.amount } = rule(u, { a, today });
    const asks = [...x.ask.filter((t) => !drop(t)).map((t) => (cut ? t.replace(cut, '') : t)), ...ask];
    return new Support({
      ...x,
      amount,
      hard: x.hard || hard,
      yes: [...x.yes, ...yes.filter(Boolean)],
      ask: asks,
      verdict: x.verdict === 'none' ? 'none' : asks.length ? 'check' : 'ok',
      facts: facts.filter(Boolean).map(([text, [name, url]]) => ({ text, name, url })),
    });
  });
}
