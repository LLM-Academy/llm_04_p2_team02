// 화면에 보여줄 지원 한 건. 판정까지 끝난 모양이다. (app/lib/domain/support.dart를 옮김)
import { daysBetween } from './util.js';

// 판정. "대상 아님"은 목록에 넣지 않으므로 없다. none은 문화 행사처럼 판정하지 않는 것.
export const VERDICT = {
  ok: { short: '맞아 보여요', long: '조건이 맞아 보여요' },
  check: { short: '확인 필요', long: '확인이 필요해요' },
  none: { short: '', long: '' },
};

// 지원금이 아니라 따로 보여줄 돈. 0은 대출이 아님.
export const LOAN = [
  { short: '', long: '', sentence: '' },
  { short: '갚는 대출', long: '갚아야 하는 대출', sentence: '지원금이 아니라 갚아야 하는 대출이에요.' },
  { short: '집을 담보로', long: '집을 담보로 받는 돈', sentence: '지원금이 아니라 집을 담보로 받는 돈이에요.' },
];
export const loanOf = (n) => (n === 1 || n === 2 ? n : 0);

// 공고 문장이 "받는 것"을 되풀이하는 지원. (박홍 님이 63건을 읽고 고름, 2026-12-31)
const REPEATS = new Set(['a6', 'a10', 'a12', 'a21', 's2', 's13', 's29', 'x902', 'x903']);

const DEFAULTS = {
  yes: Object.freeze([]), ask: Object.freeze([]), // 맞는 조건, 아직 확인할 것
  quote: '', source: '', // 공고에 적힌 문장, 공식 안내가 아닐 때만 적는 출처
  amount: '', tag: '', pay: '', fund: '', // 짧은 금액, 작은 꼬리표, 노인복지의 무료·건강보험, 훈련비
  group: '', who: '', // 묶음(돌봄, 건강 등), 누구를 위한 지원인지(어머니 등)
  facts: Object.freeze([]), // 내 답으로 더 자세해지는 내용 [{ text, name(출처), url }]
  month: 0, // 매달 받는 돈(원)
  elsewhere: false, // 다른 구에 있는 시설
  open: true, // 지금 신청을 받는지
  endsOn: null, // 신청이나 사업이 끝나는 날
  hours: '', // 정해진 요일의 정해진 시간에만 하는 지원의 시간. 예: 14~17시
  loan: 0,
  conflict: '', // 함께 받을 수 없는 지원의 id
  opens: Object.freeze([]), // 공고에 적힌, 지난 신청이 열린 날들
  added: null, // 자료에 새로 넣은 날
  hard: '', // "몇 가지 더"나 소득의 답으로 보아 어려운 이유
  unclear: false, // 접수 중인지 자료로는 알 수 없음
  soon: false, // 아직 열리지 않았고, 앞으로 열린다고 알려진 것
  said: Object.freeze([]), // 지원 화면에서 바로 답한 것 [{ text, value }]
  note: '', // 언제 어떻게 확인했는지
};

export class Support {
  // id, field, name, short, icon, verdict, get, when, url은 꼭 있어야 한다.
  constructor(values) {
    Object.assign(this, DEFAULTS, values);
  }

  // 자료 파일에서의 이름. a13(청년), s7(노인복지). 규칙 안에 적은 지원은 빈 글이다.
  get dataKey() {
    if (this.id[0] === 'a') return this.id;
    return this.id[0] === 'c' || this.id[0] === 'd' ? `s${this.id.slice(1)}` : '';
  }

  // 공고 문장이 "받는 것"과 같은 말이면 화면에 두 번 나오지 않게 뺀다.
  get quoteRepeats() {
    return REPEATS.has(this.id.startsWith('x') ? this.id : this.dataKey);
  }

  get mark() {
    return this.soon ? '예정' : this.unclear ? '접수 확인' : VERDICT[this.verdict].short;
  }

  get closedText() {
    if (this.soon) return '아직 열리지 않았어요';
    return this.unclear ? '접수 중인지 확인 필요' : '접수가 끝났어요';
  }

  // 대출은 지원 건수에 넣지 않고 따로 둔다.
  get aside() {
    return this.loan !== 0;
  }

  // 끝나는 날을 앞두고 하는 말. 예: 오늘 끝나요, 12월 31일에 끝나요, 오늘 14~17시가 마지막이에요
  endsText(today) {
    const left = daysBetween(today, this.endsOn);
    const day = left <= 0 ? '오늘' : left === 1 ? '내일' : `${this.endsOn.getMonth() + 1}월 ${this.endsOn.getDate()}일`;
    return this.hours ? `${day} ${this.hours}가 마지막이에요` : `${day}${left > 1 ? '에' : ''} 끝나요`;
  }

  // 한 달 안에 끝나는지. 화면의 "곧 끝나는 지원"에 쓴다.
  endsSoon(today) {
    if (!this.open || !this.endsOn) return false;
    const days = daysBetween(today, this.endsOn);
    return days >= 0 && days <= 31;
  }
}

export const compareVerdict = (a, b) => (a.verdict === 'ok' ? 0 : 1) - (b.verdict === 'ok' ? 0 : 1);
