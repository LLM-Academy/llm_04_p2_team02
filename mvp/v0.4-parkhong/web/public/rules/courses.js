// 신청해 볼 만한 교육. 지금 듣거나 들었던 교육과 그 종류로 거른다. 정해진 규칙이고, 공식 안내와 운영 기관 안내에서 확인한 것만 적는다.
// 2027-01-01 확인:
//   K-뉴딜 아카데미: 고용노동부 청년뉴딜(moelyouth.work24.go.kr)의 수당과 신청 방법. 자격과 횟수는 대학내일에 실린 모집 공고와
//     2026-12-04 교육포커스 기사(edu-focus.com/news/576094). 두 곳 모두 한 해 2번까지, 동시 참여와 같은 아카데미 재참여 안 됨
//   K-디지털 트레이닝: 고용24 제도 안내(SI00000423). 카드 유효기간 5년 안에 1번
//   국민내일배움카드 과정과 온라인 자격증 수강권은 지원 목록의 판정(a20, a22)을 그대로 쓴다.
const KNDA_URL = 'https://www.work24.go.kr/cm/c/f/1100/selecSystInfo.do?currentPageNo=1&recordCountPerPage=10&systId=SI00000512&systClId=SC00000391';
const KDT_URL = 'https://m.work24.go.kr/cm/c/f/1100/selecSystInfo.do?systClId=SC00000197&systId=SI00000423';

// 2027년 기업 선정 결과가 나오는 때. 그 뒤로는 모집 중인지 알 수 없어 확인하라고 한다.
const KNDA_NEXT = new Date(2027, 1, 1);

const read = (more) => {
  const sets = { study: more.study, now: more.train, did: more.trained };
  return { has: (key, ...values) => values.some((v) => sets[key]?.has(v)), told: (key) => Boolean(sets[key]?.size) };
};

// K-뉴딜 아카데미: 15~34세 미취업 청년(군 복무 기간만큼 최대 39세)
function knda(a, { has, told }, today) {
  const yes = [], ask = [];
  let hard = '';
  const job = a.jobNow;
  if (a.age < 15 || a.age > 39) hard = '15~34세를 위한 교육이에요. 군 복무를 마쳤으면 최대 39세까지예요.';
  else if (a.age <= 34) yes.push('나이가 15~34세에 들어갑니다.');
  else ask.push('15~34세 대상이지만 군 복무 기간만큼 최대 39세까지 늘려 줍니다. 해당하나요?');

  if (job === 'work') ask.push('일주일에 30시간보다 적게 일하나요? 고용보험에 든 직장인은 참여할 수 없습니다.');
  else if (job === 'self') ask.push('사업자등록이 있으면 참여할 수 없습니다. 휴업이나 폐업 상태인가요?');
  else yes.push('지금 일하지 않는 사람을 위한 교육입니다.');

  if (has('study', 'univ', 'soon')) hard ||= '학교에 다니는 동안은 어려워요. 졸업 예정이거나 휴학하면 다시 확인해 보세요.';
  else if (has('study', 'last', 'leave')) yes.push('졸업 예정자와 휴학생은 참여할 수 있습니다.');
  else if (job === 'student') ask.push('졸업 예정이거나 휴학 중인가요? 재학생은 참여할 수 없습니다.');

  if (has('now', 'knda')) hard ||= 'K-뉴딜 아카데미는 한 번에 하나만 들을 수 있어요. 지금 듣는 것이 끝난 뒤에 확인해 보세요.';
  else if (has('now', 'kdt', 'card', 'other')) hard ||= '나라나 지자체가 돈을 내는 교육을 듣는 동안은 어려워요. 끝난 뒤에 다시 확인해 보세요.';
  else if (!told('now') || has('now', 'unsure')) ask.push('나라나 지자체가 돈을 내는 다른 교육을 듣고 있지 않나요?');
  else yes.push('나라나 지자체가 돈을 내는 교육을 지금 듣고 있지 않습니다.');

  if (has('did', 'knda2')) hard ||= 'K-뉴딜 아카데미는 한 해에 2번까지예요. 내년에 다시 확인해 보세요.';
  else if (has('did', 'knda')) ask.push('들었던 아카데미는 다시 신청할 수 없습니다. 다른 아카데미인지 확인하세요. 한 해에 2번까지입니다.');
  return {
    id: 'knda', name: 'K-뉴딜 아카데미', kind: '대기업이 하는 교육', yes, ask, hard,
    mark: today < KNDA_NEXT ? '예정' : '접수 확인',
    get: '교육비 무료. 3개월 이상, 400시간 이상. 비수도권은 한 달 출석률이 80% 이상이면 월 50만 원',
    when: '2026년 신청은 11월까지였음. 2027년 기업 선정 결과는 1월 말에 나올 예정이고, 그 뒤 고용24에서 과정을 확인',
    url: KNDA_URL,
  };
}

// K-디지털 트레이닝: 국민내일배움카드가 있어야 하고, 카드 유효기간(5년) 안에 1번
function kdt(card, { has, told }) {
  const yes = [...card.yes], ask = card.ask.filter((t) => !t.startsWith('이미 들은 교육과 비슷한'));
  let hard = card.hard && `국민내일배움카드가 있어야 해요. ${card.hard}`;
  if (has('now', 'kdt') || has('did', 'kdt')) hard ||= '국민내일배움카드 유효기간 5년 안에 1번만 지원해요. 카드를 새로 받았는지 확인해 보세요.';
  else if (!told('did') || has('did', 'unsure')) ask.push('최근 5년 안에 K-디지털 트레이닝을 들은 적이 없나요? 중간에 그만둔 것도 들어갑니다.');
  else yes.push('K-디지털 트레이닝을 들은 적이 없습니다.');
  if (has('now', 'card', 'knda', 'unsure')) ask.push('지금 듣는 교육과 함께 들을 수 있는지 고용센터(1350)에 확인하세요.');
  return {
    id: 'kdt', name: 'K-디지털 트레이닝', kind: '국비 부트캠프', yes, ask, hard, mark: '',
    get: '수강료의 90% 이상 지원, 내 돈은 최대 60만 원. 조건에 맞으면 훈련장려금 월 최대 20만 원',
    when: '상시. 내일배움카드를 받은 뒤 고용24에서 과정을 골라 신청', url: KDT_URL,
  };
}

// r의 답으로 본 교육들. fit은 신청해 볼 만한 것, hard는 지금은 어려워 보이는 것.
export function coursesOf(r) {
  const a = r.answers, said = read(a.more), out = [knda(a, said, r.today)];
  const card = r.supports.find((x) => x.id === 'a20' && x.open), online = r.supports.find((x) => x.id === 'a22' && x.open);
  if (card) {
    out.push(kdt(card, said));
    const { yes, hard, get, when, url } = card, ask = [...card.ask];
    if (said.has('now', 'kdt', 'card', 'knda', 'unsure')) ask.push('지금 듣는 교육과 함께 들을 수 있는지 고용센터(1350)에 확인하세요.');
    out.push({ id: 'card', name: '국민내일배움카드 과정', kind: '직업훈련', yes, ask, hard, mark: '', get, when, url, item: 'a20' });
  }
  if (online) {
    const { yes, hard, get, when, url } = online, ask = [...online.ask];
    if (said.has('now', 'knda', 'kdt', 'card', 'other', 'unsure') || said.has('did', 'knda', 'knda2', 'kdt', 'card', 'other', 'unsure')) ask.push('다른 교육을 듣거나 들었어도 되는지 공고에서 확인하세요.');
    out.push({ id: 'online', name: '온라인 자격증 수강권', kind: '잡업 프로젝트', yes, ask, hard, mark: '', get, when, url, item: 'a22' });
  }
  for (const c of out) c.verdict = c.ask.length ? 'check' : 'ok';
  const order = (c) => (c.mark ? 2 : 0) + (c.verdict === 'ok' ? 0 : 1);
  return { fit: out.filter((c) => !c.hard).sort((x, y) => order(x) - order(y)), hard: out.filter((c) => c.hard) };
}
