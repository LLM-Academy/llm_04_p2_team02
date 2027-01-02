// 조건 고르기에서 고른 답. 이름과 연락처는 받지 않는다. (app/lib/domain/answers.dart를 옮김)
import { josa, strings } from './util.js';

export const OUTSIDE = '광주 밖';
export const GU_NAMES = ['북구', '광산구', '서구', '동구', '남구'];
export const STAGE_NAMES = ['이사 전', '이사 직후', '첫 달', '3개월 안'];
export const NOW_NAMES = { seek: '구직 중', student: '학생', rest: '쉬는 중' };

// pick의 열쇠와 값
//   sex f·m·na, live yes·no, since no(계속 살고 있음)·0(곧 이사)·1(2주 안)·2(한 달 안)·3(3개월 안에 이사함)
//   when m1·m3·later·unk, gu 구, job work·self·none, now seek·student·rest
//   workSame·workGu, shopSame·shopGu, parentSame·parentGu, who 어머니·아버지·두 분, parentHome alone·couple
//   nth 1·2·3(몇째), lived lt6·ge6(그 구에 6개월), weeks lt16·ge16
//   company sme·big·unknown, income "0-3600", staff none·some, sales under·over, insurance yes·no·unknown
//   rent 월세·전세, house yes·no, apart yes·no(부모님과 따로), people 1~6, monthly "1280000:1530000"
export class Answers {
  constructor({ age = null, parentAge = null, noFamily = false, kidYear = null, kidMonth = null, pick, family, extra, priority, birth = null, more, said, sample = false } = {}) {
    Object.assign(this, { age, parentAge, noFamily, kidYear, kidMonth });
    this.pick = { ...pick };
    this.family = [...(family ?? [])]; // parent, kid, preg, wed(예비 부부), multi(다문화 가족)
    this.extra = new Set(extra); // "더 고르기"의 묶음. 장애나 전세사기처럼 민감한 것이 있어 저장하지 않는다.
    this.priority = [...(priority ?? [])]; // 더 크게 보고 싶다고 고른 분야
    this.birth = birth && { ...birth }; // 생년월일 { year, month, day }. 만 나이를 셈할 때만 쓰고 저장하지 않는다.
    this.more = { ...more }; // 보증금, 교육 이력처럼 저장하지 않는 선택 사항. { 질문: Set(고른 값) }
    this.said = { ...said }; // 지원 화면에서 바로 답한 것 { 확인할 것의 글: fit·not·unsure }. 저장하지 않는다.
    this.sample = sample; // 고용24에서 불러오는 모습을 보여주는 가상 인물인지. 저장하지 않는다.
  }

  // 다문화 가족인지와 "더 고르기"의 답, 생년월일, 저장하지 않는 선택 사항(more), 지원 화면에서 답한 것(said)은 민감할 수 있어 저장하는 모양에서 뺀다.
  toJSON() {
    const { age, parentAge, kidYear, kidMonth, priority, pick } = this;
    const family = this.family.filter((who) => who !== 'multi');
    const noFamily = this.noFamily || (this.family.length > 0 && family.length === 0);
    return { age, parentAge, kidYear, kidMonth, family, noFamily, priority, pick };
  }

  static fromJSON(json) {
    return new Answers({ ...json, family: strings(json.family), priority: strings(json.priority) });
  }

  copy() {
    return new Answers(this);
  }

  get gu() {
    return this.pick.gu ?? null;
  }

  has(who) {
    return this.family.includes(who);
  }

  get kidKnown() {
    return this.kidYear !== null && this.kidMonth !== null;
  }

  // 이사 단계. 0 이사 전, 1 이사 직후, 2 첫 달, 3 3개월 안. 이사와 상관없으면 null.
  get stage() {
    if (this.pick.live === 'no') return 0;
    return this.pick.live === 'yes' && /^\d+$/.test(this.pick.since ?? '') ? Number(this.pick.since) : null;
  }

  // work, self, seek, student, rest
  get jobNow() {
    return (this.pick.job === 'none' ? this.pick.now : this.pick.job) ?? null;
  }

  // 직장이나 가게가 있는 구
  get workplace() {
    const { job, workSame, workGu, shopSame, shopGu } = this.pick;
    if (job === 'work') return (workSame === 'yes' ? this.gu : workGu) ?? null;
    if (job === 'self') return (shopSame === 'yes' ? this.gu : shopGu) ?? null;
    return null;
  }

  // 하나만 고르는 질문의 답을 넣는다. 앞의 답이 바뀌어 맞지 않게 된 답은 지워서 다시 고르게 한다.
  choose(key, value) {
    const { pick } = this, same = pick[key] === value;
    pick[key] = value;
    // 사는 구와 같은 구가 되면 직장이나 가게가 있는 곳을 다시 고른다.
    if (key === 'gu') {
      for (const place of ['workGu', 'shopGu']) if (pick[place] === value) delete pick[place];
    }
    // 일과 구가 바뀌면 그에 맞춰 물은 것도 다시 묻는다.
    if (key === 'job') for (const q of ['tenure', 'wage', 'hours', 'regular', 'size']) delete this.more[q];
    if (key === 'job' && !same) for (const q of ['train', 'trained']) delete this.more[q];
    if (key === 'gu') delete this.more.lived;
    if (key === 'people') delete pick.monthly; // 가족 수에 따라 소득 칸이 달라짐
    if (key === 'who' && value === '두 분' && pick.parentHome === 'alone') delete pick.parentHome; // 두 분이면 "혼자 사세요"는 맞지 않음
  }

  clear(key) {
    delete this.pick[key];
    if (key === 'people') delete this.pick.monthly;
  }

  // 저장하지 않는 선택 사항의 답. 다시 누르면 풀린다. 여러 개를 고르는 질문에서 "없어요"는 다른 것과 함께 고르지 않는다.
  toggleMore(key, value, many) {
    const old = this.more[key] ?? new Set(), on = !old.has(value);
    const rest = many && value !== 'none' ? [...old].filter((v) => v !== value && v !== 'none') : [];
    const next = new Set(on ? [...rest, value] : rest);
    if (next.size) this.more = { ...this.more, [key]: next };
    else delete this.more[key];
  }

  // 확인할 것에 바로 답한다. value가 없으면 답을 지운다.
  say(text, value) {
    const { [text]: old, ...rest } = this.said;
    this.said = value ? { ...rest, [text]: value } : rest;
  }

  toggleExtra(group) {
    if (!this.extra.delete(group)) this.extra.add(group);
  }

  toggleFamily(who, on) {
    this.family = ['parent', 'kid', 'preg', 'wed', 'multi'].filter((k) => (k === who ? on : this.has(k)));
    if (this.family.length) this.noFamily = false;
    if (this.has('wed')) this.extra.delete('marry'); // 예비 부부와 "결혼했어요"는 함께 고르지 않음
  }

  // 중요하다고 고른 분야. 목록에서 먼저 보인다.
  togglePriority(field, on) {
    this.priority = this.priority.filter((f) => f !== field);
    if (on) this.priority.push(field);
  }

  setNoFamily(on) {
    this.noFamily = on;
    if (on) this.family = [];
  }

  // 모시는 부모님을 부르는 말
  get parentName() {
    const { who } = this.pick;
    return !who || who === '두 분' ? '부모님' : who;
  }
}

// 메인화면 위쪽의 짧은 소개. 예: 39세, 북구, 구직 중, 72세 어머니
export function tagsOf(a) {
  const { job, now } = a.pick;
  return [
    `${a.age}세`,
    a.gu,
    job === 'none' ? NOW_NAMES[now] : job === 'work' ? '직장인' : '소상공인',
    a.has('kid') && '아이',
    a.has('preg') && '임신',
    a.has('wed') && '예비 부부',
    a.has('parent') && [a.parentAge !== null && `${a.parentAge}세`, a.parentName].filter(Boolean).join(' '),
  ].filter(Boolean);
}

// 채팅 화면의 주소. 나이와 구만 넘긴다. # 뒤의 값은 서버로 가지 않고, 채팅 화면이 읽은 뒤 주소창에서 지운다.
// 시연용이면 ?demo를 붙여, 돌아올 때도 시연용 주소로 온다.
export const chatLink = (a, demo = false) => `/chat/${demo ? '?demo' : ''}#${new URLSearchParams({ age: a.age, gu: a.gu })}`;

// "어머니를", "부모님을"
export const kinObject = (who) => josa(who || '부모님', '을', '를');

// 발표와 확인에 쓰는 예시 인물. 모두 가상 인물이다.
export const EXAMPLES = [
  {
    name: '지수, 27세 직장인, 혼자 이사',
    make: () => new Answers({
      age: 27, noFamily: true,
      pick: { sex: 'na', live: 'no', when: 'm1', gu: '북구', job: 'work', workSame: 'yes', company: 'sme', income: '0-3600', rent: '월세', house: 'no' },
    }),
  },
  {
    name: '유진, 35세 사장님, 아이 1명',
    make: () => new Answers({
      age: 35, kidYear: 2026, kidMonth: 3, family: ['kid'],
      pick: { sex: 'na', live: 'yes', gu: '북구', job: 'self', shopSame: 'yes', nth: '1', lived: 'ge6', staff: 'none', sales: 'under', insurance: 'unknown' },
    }),
  },
  {
    name: '현우, 39세 구직 중, 어머니 부양',
    make: () => new Answers({
      age: 39, parentAge: 72, family: ['parent'],
      pick: { sex: 'na', live: 'yes', gu: '북구', job: 'none', now: 'seek', parentSame: 'yes', who: '어머니' },
    }),
  },
];
