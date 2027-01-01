// 가족·육아와 소상공인 지원. 고른 답에 맞춰 금액과 조건이 달라져 코드로 적는다. (app/lib/domain/life_rules.dart를 옮김)
// 바탕: 홍경석 가족·육아 조사, 박홍 소상공인 조사. 공고 원문과 사람이 다시 대조해야 한다.
import { OUTSIDE } from './answers.js';
import { Support } from './support.js';
import { daysBetween } from './util.js';

// www.광주아이키움.kr (한글 주소는 열리지 않을 수 있어 바꿔 적음)
const KIUM = 'https://www.xn--hc0by27bu6atul3dc6t.kr/main/contents/';
const NTH_NAMES = ['', '첫째', '둘째', '셋째 이상'];

// 2026년 12월 31일에 끝나는 지원들. 지나면 저절로 "올해 접수 끝"이 된다.
const YEAR_END = new Date(2026, 11, 31);

// 조건에 맞는 줄만 남긴다.
const only = (...lines) => lines.filter(Boolean);

// 한 분야의 지원을 모은다. closed는 접수가 끝났다고 자료에 적은 지원.
function collect(field, today, closed) {
  const items = [];
  const add = ({ open = true, endsOn = null, ...item }) => {
    const note = closed[item.id];
    if (note !== undefined) {
      open = false;
      item = { ...item, icon: 'closed', when: note, ask: item.ask.filter((t) => !t.includes('예산이 남았는지')) };
    }
    items.push(new Support({
      ...item,
      field,
      verdict: item.ask.length ? 'check' : 'ok',
      endsOn,
      open: open && (endsOn === null || daysBetween(today, endsOn) >= 0),
    }));
  };
  return { items, add };
}

// within은 가구 소득이 중위소득의 몇 % 안인지. 모르면 null.
export function familySupports(a, today, { within = () => null, closed = {} } = {}) {
  const { items, add } = collect('family', today, closed);
  const { gu } = a;
  const long = a.stage === null && a.pick.lived === 'ge6'; // 그 구에 6개월 넘게 살았는지
  // 태어난 달부터 이번 달까지 몇 개월인지
  const age = a.has('kid') && a.kidKnown ? (today.getFullYear() - a.kidYear) * 12 + today.getMonth() + 1 - a.kidMonth : null;

  if (age !== null) {
    const nth = Number(a.pick.nth ?? '1'), first = nth === 1, who = NTH_NAMES[nth];
    if (age < 24) {
      add({
        id: 'b1', name: '부모급여', short: '부모급여', icon: 'coin', amount: age < 12 ? '월 100만 원' : '월 50만 원',
        get: '0세 월 100만 원, 1세 월 50만 원. 어린이집을 다니면 차액', when: '주민센터, 복지로에서 신청',
        yes: ['아이가 0~23개월에 들어갑니다.'], ask: [], url: `${KIUM}childNewAdo25`, month: age < 12 ? 1_000_000 : 500_000,
      });
    }
    // 2026년은 9세 미만, 2027년부터 10세 미만. (팀 표 33번의 법령 안내)
    const until = today.getFullYear() < 2027 ? 9 : 10;
    if (age < until * 12) {
      add({
        id: 'b2', name: '아동수당', short: '아동수당', icon: 'baby', amount: '월 10만 5천 원',
        get: '광주 월 10만 5천 원', when: '주민센터, 온라인에서 신청',
        yes: [`${today.getFullYear()}년 기준 ${until}세 미만입니다.`], ask: [], url: `${KIUM}infant2`, month: 105_000,
      });
    }
    if (age < 24) {
      add({
        id: 'b3', name: '첫만남이용권', short: '첫만남이용권', icon: 'gift', amount: first ? '200만 원' : '300만 원',
        get: `${who} ${first ? 200 : 300}만 원 바우처. 출생일부터 2년 안에 사용`, when: '동 행정복지센터, 복지로, 정부24에서 신청',
        yes: [`출생신고한 ${who} 아이입니다.`],
        ask: age < 12 ? [] : ['태어난 지 1년이 지났어요. 안내마다 1년, 2년으로 달라서 주민센터에 확인하세요.'], url: `${KIUM}childNewAdo22`,
      });
    }
    if (a.kidYear >= (first ? 2026 : 2025)) {
      add({
        id: 'b4', name: '출생가정 축하 상생카드', short: '출생축하 카드', icon: 'card', amount: '50만 원',
        get: '상생카드 50만 원',
        when: first ? '첫째는 출생신고 때 동 행정복지센터에서 신청' : '둘째부터는 태어난 지 12개월 뒤 동 행정복지센터에서 신청',
        yes: only(first ? '2026년 이후에 태어난 첫째입니다.' : '2025년 이후에 태어난 둘째 이상입니다.', long && `${gu}에 6개월 넘게 살았습니다.`),
        ask: long ? [] : ['아이가 태어나기 3개월 전부터 부모 중 한 명이 광주에 살았나요?'], url: `${KIUM}childNewAdo33`,
      });
    }
    const cash = ({
      동구: ['', '20만 원', '20만 원', '20만 원'],
      서구: ['', '', '', '20만 원'],
      남구: ['', '', '10만 원', '20만 원부터'],
      북구: ['', '', '10만 원', '20만 원'],
    }[gu] ?? ['', '', '20만 원', '45만 원부터'])[nth];
    if (cash && age < 12) {
      add({
        id: 'b13', name: `${gu} 출생축하금`, short: '출생축하금', icon: 'gift', amount: cash,
        get: `${who} ${cash}`, when: '출생신고 때 동 행정복지센터에서 신청',
        yes: [`${gu}에서 ${who} 아이에게 줍니다.`],
        ask: ['출생신고 때 신청하는 지원입니다. 아직 받지 않았다면 지금도 되는지 물어보세요.'], url: `${KIUM}childnewado21`,
      });
    }
    const escort = {
      동구: { under: 19, amount: '무료', phone: '062-670-0575', until: '18세까지', get: '병원에 함께 가 줌. 동구는 무료' },
      남구: { under: 19, amount: '무료', phone: '062-670-0577', until: '18세까지', get: '병원에 함께 가 줌. 남구는 무료' },
      북구: { under: 13, amount: '1,000원에 이용', phone: '062-251-4921', until: '12세까지', get: '병원에 함께 가 줌. 북구 이용료 1,000원' },
      광산구: { under: 13, amount: '이용료 돌려줌', phone: '062-942-9332', until: '12세까지', get: '병원에 함께 가 줌. 하루 6시간, 한 해 5번까지 이용료를 나중에 돌려줌' },
    }[gu];
    if (escort && age < escort.under * 12 && (gu !== '광산구' || age >= 3)) {
      add({
        id: 'b5', name: '아동 병원동행', short: '병원 동행', icon: 'hospital', amount: escort.amount,
        get: escort.get, when: `전화 신청 ${escort.phone}`,
        yes: [`${gu}에 살고, ${escort.until}에 들어갑니다.`],
        ask: only(gu === '광산구' && '맞벌이, 다자녀, 한부모처럼 아이를 돌보기 어려운 가정인가요?'), url: `${KIUM}infant40`,
        endsOn: gu === '광산구' ? YEAR_END : null,
      });
    }
    const { staff, insurance } = a.pick;
    if (a.jobNow === 'self' && staff !== 'some' && age < 12) {
      const none = insurance === 'no';
      add({
        id: 'b6', name: '고용보험 미적용자 출산급여', short: '출산급여', icon: 'receipt', amount: '150만 원',
        get: '출산 시 150만 원', when: '출산일부터 1년 안에 고용24에서 신청',
        yes: only(staff && '직원이 없는 1인 사장님입니다.', none && '고용보험에 가입하지 않았습니다.'),
        ask: only(!staff && '직원이 없는 1인 사장님인가요?', !none && '고용보험에 가입하지 않았나요?'),
        url: 'https://m.work24.go.kr/cm/c/f/1100/selecSystInfo.do?systClId=SC00000250&systId=SI00000533',
      });
    }
    if (gu === '북구' && age <= 24) {
      add({
        id: 'b7', name: '아이맘 교통비 (택시 쿠폰)', short: '택시 쿠폰', icon: 'taxi', amount: '5만 원',
        get: '병원 갈 때 쓰는 택시 쿠폰 5만 원', when: '온라인, 방문 신청. 062-410-8028',
        yes: [long ? '24개월 이하 아이가 있고, 북구에 6개월 넘게 살았습니다.' : '24개월 이하 아이가 있습니다.'],
        ask: only(!long && '부모 중 한 명이 북구에 6개월 넘게 살았나요?', '안내가 2025년에 고친 것입니다. 지금도 하는지 전화로 확인하세요.'), url: `${KIUM}infant39`,
      });
    }
    if (age >= 3 && age < 156) {
      const fits = within(250);
      const next = today.getFullYear() >= 2027; // 2027년부터 건강보험료 대신 소득과 재산을 함께 본다. 기사로 확인
      add({
        id: 'b8', name: '아이돌봄서비스', short: '아이돌봄', icon: 'stroller', amount: '이용료 일부',
        get: next ? '시간당 기본 13,430원. 중위소득 250% 이하는 소득과 재산에 따라 일부 지원' : '시간당 기본 12,790원. 중위소득 250% 이하는 소득에 따라 일부 지원', when: '주민센터에서 소득 판정 후 구별 기관. 대표번호 1577-2514',
        yes: only('생후 3개월~12세 아이가 있습니다.', fits === true && '가구 소득이 중위소득 250% 이하로 보입니다.'),
        ask: only(
          '돌볼 사람이 없는 가정인가요?',
          next && '2027년부터 소득과 재산을 함께 봅니다. 지원 비율은 주민센터에 확인하세요.',
          fits === null && '가구 소득이 중위소득 250% 이하인가요?',
          fits === false && '가구 소득이 중위소득 250%를 넘어 보입니다. 이용료를 모두 내야 할 수 있으니 확인하세요.',
        ),
        url: `${KIUM}infant15`,
      });
    }
    if (age <= 1) {
      add({
        id: 'b14', name: '산모·신생아 건강관리', short: '산모·신생아 관리', icon: 'care', amount: '방문 10~25일',
        get: '건강관리사가 10~25일 방문. 지원금은 소득에 따라 다름', when: '보건소, 복지로, 정부24. 출산 후 30일 안에 신청하는 것이 안전',
        yes: ['최근에 출산한 가정입니다.'],
        ask: ['소득에 따라 지원금이 다릅니다.', '신청 기한이 안내마다 30일, 60일로 다릅니다. 보건소에 확인하세요.'], url: `${KIUM}childNewAdo10`,
      });
    }
  }

  const pregnant = a.has('preg');
  if (pregnant) {
    add({
      id: 'b15', name: '임신·출산 진료비', short: '임신·출산 진료비', icon: 'health', amount: '100만 원',
      get: '임신 1회 100만 원 바우처. 쌍둥이 이상은 더 줌', when: '건강보험공단(1577-1000), 국민행복카드 카드사',
      yes: [a.pick.sex === 'm' ? '배우자가 임신 중입니다.' : '임신 중입니다.'], ask: [], url: `${KIUM}prgncyInftiy2`,
    });
    if (gu === '서구' && a.pick.weeks !== 'lt16') {
      add({
        id: 'b16', name: '모아모아 행복보따리', short: '행복보따리', icon: 'gift', amount: '10만 원 상당',
        get: '출산용품 10만 원 상당', when: '행정복지센터, 서구보건소, 정부24. 062-350-4137',
        yes: ['서구에 사는 16주 이상 임신부입니다.'], ask: [], url: `${KIUM}prgncyInftiy28`,
      });
    }
    add({
      id: 'b17', name: '임신부 가사지원', short: '임신부 가사지원', icon: 'closed', amount: '최대 20만 원',
      get: '청소, 정리수납 비용 최대 20만 원', when: '2026년 하반기는 7/28~9/30. 2027년 모집은 확인 필요',
      yes: ['임신 중입니다.'], ask: ['광주 5개 구에 3개월 넘게 살았나요?'], url: `${KIUM}prgncyInftiy25`, open: false,
    });
  }
  if (gu === '동구' && (pregnant || (age !== null && age <= 24))) {
    add({
      id: 'b18', name: '맘택시', short: '맘택시', icon: 'taxi', amount: '월 최대 3만 원',
      get: '택시비 월 최대 3만 원', when: '보건소, 행정복지센터, 보조금24. 062-608-3332',
      yes: [pregnant ? '동구에 사는 임신부입니다.' : '동구에 살고, 24개월 이하 아이가 있습니다.'], ask: [], url: `${KIUM}prgncylnftiy13`,
    });
  }
  return items;
}

export function shopSupports(a, today, { closed = {} } = {}) {
  if (a.jobNow !== 'self') return [];
  const { items, add } = collect('shop', today, closed);
  const biz = 'https://www.gjbizinfo.or.kr/online.do?pageId=www63';
  const detail = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000';
  const { staff, sales, insurance } = a.pick, shopGu = a.workplace;
  // 광주에서 하는 지원은 가게가 광주 밖이면 확인이 필요함
  const far = shopGu === OUTSIDE && '가게가 광주 밖에 있어도 되는지 확인하세요.';

  if (sales !== 'over') {
    add({
      id: 'b9', name: '소상공인 경영안정 바우처', short: '경영안정 바우처', icon: 'card', amount: '25만 원',
      get: '25만 원 바우처', when: '12월 31일 18시까지 소상공인24에서 신청',
      yes: only(sales === 'under' && '2025년 매출이 1억 400만 원 미만입니다.'),
      ask: only(sales !== 'under' && '2025년 매출이 0원보다 많고 1억 400만 원 미만인가요?'), url: 'https://voucher.sbiz24.kr/', endsOn: YEAR_END,
    });
  }
  if (staff === 'none' && insurance !== 'no') {
    add({
      id: 'b10', name: '1인 소상공인 사회보험료', short: '사회보험료', icon: 'shield', amount: '낸 보험료 일부',
      get: '낸 고용보험료 20%, 산재보험료 50% (최대 3년)', when: '12월 31일 17시까지 광주 기업지원시스템에서 신청',
      yes: only('직원이 없는 1인 사장님입니다.', insurance === 'yes' && '고용보험이나 산재보험에 가입했습니다.'),
      ask: only(insurance !== 'yes' && '고용보험이나 산재보험에 가입했나요?', far), url: biz, endsOn: YEAR_END,
    });
  }
  if (!staff) {
    add({
      id: 'b19', name: '소상공인 사회보험료', short: '사회보험료', icon: 'shield', amount: '낸 보험료 일부',
      get: '혼자 일하면 낸 고용보험료 20%, 산재보험료 50%. 직원이 있으면 두루누리 지원을 뺀 사업주 부담분', when: '12월 31일 17시까지 광주 기업지원시스템에서 신청',
      yes: ['소상공인입니다.'],
      ask: only('직원이 있나요? 있다면 10명보다 적나요?', '고용보험이나 산재보험에 가입했나요?', far), url: biz, endsOn: YEAR_END,
    });
  }
  if (staff === 'some') {
    add({
      id: 'b19', name: '직원이 있는 소상공인 사회보험료', short: '사회보험료', icon: 'shield', amount: '사업주 부담분',
      get: '두루누리 지원을 뺀 사업주 부담분', when: '12월 31일 17시까지 광주 기업지원시스템에서 신청',
      yes: ['직원이 있는 사장님입니다.'],
      ask: only('직원이 10명보다 적나요?', '두루누리 지원을 받고 있나요?', far), url: biz, endsOn: YEAR_END,
    });
  }
  if (insurance !== 'no') {
    add({
      id: 'b11', name: '자영업자 고용보험료 지원', short: '고용보험료', icon: 'receipt', amount: '50~80% 지원',
      get: '낸 보험료의 50~80% (최대 5년)', when: '예산이 떨어질 때까지 소상공인24에서 신청',
      yes: ['자영업자입니다.'], ask: ['자영업자 고용보험에 가입했나요?', '예산이 남았는지 확인하세요.'], url: `${detail}117022`,
    });
  }
  if ((shopGu ?? a.gu) === '광산구' && sales !== 'over') {
    add({
      id: 'b20', name: '광산구 카드수수료 지원', short: '카드수수료', icon: 'percent', amount: '최대 30만 원',
      get: '카드매출의 0.4%, 최대 30만 원', when: '12월 31일까지 광산구청 방문, 이메일',
      yes: only(shopGu ? '가게가 광산구에 있습니다.' : '광산구 사장님입니다.', sales === 'under' && '2025년 매출이 2억 원 이하입니다.'),
      ask: only(shopGu ? '빌려 쓰는 가게인가요?' : '가게가 광산구에 있고, 빌려 쓰는 가게인가요?', sales !== 'under' && '2025년 매출이 2억 원 이하인가요?'),
      url: `${detail}128272`, endsOn: YEAR_END,
    });
  }
  add({
    id: 'b12', name: '소상공인 특례보증', short: '특례보증', icon: 'key', amount: '대출 보증',
    get: '최대 5천만 원 대출 보증, 1년간 이자 3~4% 지원', when: '예산이 떨어질 때까지. 보증드림 앱, 광주신용보증재단',
    yes: ['자영업자입니다.'], ask: only('신용점수(NICE)가 350점 이상인가요?', '예산이 남았는지 확인하세요.', far), url: `${detail}120715`, loan: 1,
  });
  return items;
}
