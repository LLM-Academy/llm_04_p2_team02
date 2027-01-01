// 노인복지 판정 규칙. 자료는 senior.json의 rule에 있다. (app/lib/domain/senior_rules.dart를 옮김)
//
// min 나이, minBy 구별 나이, ageSoft 나이가 안 맞아도 예외가 있음, bornBy 이 해까지 태어난 사람, gu 사는 구 제한,
// near 그 구에 있는 시설(주소 무관), move 전입신고가 필요함, wait 살아야 하는 해, need 꼭 필요한 답,
// soft 있으면 맞고 없어도 예외가 있는 답, any 하나만 맞으면 되는 답, bar 있으면 안 되는 답, ask 늘 물어볼 것,
// closed 지금 모집이 끝남, months 해마다 신청을 받는 달(부터, 까지)
import { OUTSIDE } from './answers.js';
import { Support, loanOf } from './support.js';
import { parseDay, strings } from './util.js';

export const SENIOR_GROUPS = ['돌봄', '건강', '생활비', '교통', '일·여가', '보훈'];

// 답마다: 맞을 때, 모를 때, 아닐 때
const TEXT = {
  pension: ['기초연금을 받고 있습니다.', '기초연금을 받고 있나요?', '기초연금을 받는 사람만 됩니다.'],
  low: ['기초생활수급자나 차상위입니다.', '기초생활수급자나 차상위인가요?', '기초생활수급자나 차상위가 아니어도 되는 경우가 있는지 확인하세요.'],
  ltc: ['장기요양 등급이 있습니다.', '장기요양 등급이 있나요?', '장기요양 등급이 없어도 되는 경우가 있는지 확인하세요.'],
  dementia: ['치매 진단을 받았습니다.', '치매 진단을 받고 약을 먹고 있나요?', '치매 진단을 받은 사람만 됩니다.'],
};

// 자료의 칸에는 드러나지 않지만, 광주 밖에 살면 빼는 지원 (앱의 목록 그대로)
const LOCAL_IDS = [31, 32, 33, 34];

// u: gu, moved(전입했는지), home(alone·couple·child·three), known({pension, low, ltc, dementia}: 모르면 없음), veteran(war·merit·none·null)
export function judgeSenior(s, u, today, born) {
  const yes = [], ask = [], no = [];
  const known = u.known ?? {}, year = today.getFullYear();

  const min = s.minBy?.[u.gu] ?? s.min ?? null;
  if (min !== null) {
    const turning = year - born; // 올해 생일이 지나면 되는 나이
    // 만 나이를 알면 생일이 지났는지 다시 묻지 않는다.
    if ((u.age ?? turning - 1) >= min) yes.push(`만 ${min}세 이상입니다.`);
    else if (turning === min) ask.push(`올해 만 ${min}세 생일이 지났나요?`);
    else if (s.ageSoft) ask.push(s.ageSoft);
    else no.push(`만 ${min}세가 되지 않았습니다.`);
  }
  if (s.bornBy != null) {
    if (born <= s.bornBy) yes.push(`${s.bornBy}년까지 태어난 사람에 들어갑니다.`);
    // 나이만 알면 생일이 지났는지에 따라 태어난 해가 한 해 이를 수 있다. 올해 만 65세가 1961년생일 수도, 1962년생일 수도 있다.
    else if (born === s.bornBy + 1) ask.push(`${s.bornBy}년까지 태어났나요?`);
    else no.push(`${s.bornBy}년까지 태어난 사람만 됩니다.`);
  }

  const gu = s.gu ?? null;
  if (gu !== null && gu !== u.gu) {
    no.push(`${gu}에 사는 사람만 됩니다.`);
  } else if (s.wait != null) {
    // 산 기간은 아직 묻지 않아 확인할 것으로 둔다. (아래 seniorSupports)
    if (!u.moved) no.push(`전입한 날부터 ${s.wait}년이 지나야 합니다.`);
  } else if (s.move === 1 || gu !== null) {
    if (u.moved) yes.push('전입신고를 했습니다.');
    else ask.push('이사하고 전입신고를 한 뒤에 신청하세요.');
  }
  if (s.near && s.near !== u.gu) yes.push(`${s.near}에 있는 곳입니다. 다른 구 주민도 갈 수 있습니다.`);

  const have = s.have != null && known[s.have] === true;
  if (have) yes.push('이미 받고 있다고 답했습니다.');
  for (const key of strings(s.need)) {
    const [fits, unknown, not] = TEXT[key];
    if (known[key] === true) yes.push(fits);
    else if (known[key] === false) no.push(not);
    else ask.push(unknown);
  }
  for (const key of strings(s.soft)) {
    const [fits, unknown, not] = TEXT[key];
    if (known[key] === true) yes.push(fits);
    else ask.push(known[key] === false ? not : unknown);
  }
  if (s.any) {
    if (s.any.some((key) => known[key] === true)) yes.push('기초연금이나 기초생활수급, 차상위에 해당합니다.');
    else if (s.any.every((key) => known[key] === false)) no.push('기초연금, 기초생활수급, 차상위 중 하나여야 합니다.');
    else ask.push('기초연금, 기초생활수급, 차상위 중 하나에 해당하나요?');
  }
  for (const key of strings(s.bar)) {
    if (known[key] === true) no.push('장기요양 등급이 있으면 받을 수 없습니다.');
    else if (known[key] == null) ask.push('장기요양 등급이 있나요? 있으면 받을 수 없습니다.');
  }
  if (s.home) {
    const fits = u.home == null ? '' : s.home[u.home];
    if (fits === '') ask.push('누구와 함께 사나요?');
    else if (fits === 1) yes.push('함께 사는 사람 조건이 맞습니다.');
    else if (typeof fits === 'string') ask.push(fits);
    else no.push('함께 사는 사람 조건이 맞지 않습니다.');
  }
  if (s.vet) {
    if (u.veteran === s.vet) yes.push('보훈 조건에 맞습니다.');
    else if (u.veteran == null) ask.push('참전유공자나 국가보훈대상자인가요?');
    else no.push('보훈 조건에 맞지 않습니다.');
  }
  if (!have) ask.push(...strings(s.ask));
  return { yes, ask, no };
}

// u에 더해: keyPrefix(부모님은 c, 본인은 d), age(모르면 null), who(어머니 등)
export function seniorSupports(catalog, u, today) {
  const away = u.gu === OUTSIDE, year = today.getFullYear(), month = today.getMonth() + 1;
  const out = [];
  for (const s of catalog.senior) {
    const { rule } = s;
    const local = ['move', 'wait', 'gu', 'near'].some((key) => key in rule) || LOCAL_IDS.includes(s.id);
    if (away && local) continue;

    // 부모님 나이를 모르면 나이 조건이 있는 지원은 모두 남기고, 맞다고 하지 않고 나이를 확인할 것으로 둔다.
    const unknown = u.age == null && (rule.min != null || rule.bornBy != null);
    const born = year - (u.age ?? 101);
    let { yes, ask, no } = judgeSenior(rule, u, today, born);
    if (no.length) continue;
    if (unknown) {
      yes = yes.filter((t) => !t.startsWith('만 ') && !t.includes('년까지 태어난'));
      ask = [rule.min != null ? `만 ${rule.minBy?.[u.gu] ?? rule.min}세가 넘으셨나요?` : `${rule.bornBy}년까지 태어나셨나요?`, ...ask];
    }
    if (rule.wait != null) ask = [...ask, `${u.gu}에 ${rule.wait}년 넘게 살았나요?`];

    const months = rule.months ?? null;
    out.push(new Support({
      id: `${u.keyPrefix}${s.id}`,
      field: 'senior',
      group: s.group,
      elsewhere: s.facilityGu != null && s.facilityGu !== u.gu,
      who: u.who ?? '',
      name: s.name,
      short: s.short,
      icon: s.icon,
      verdict: ask.length ? 'check' : 'ok',
      tag: s.tag ?? '',
      pay: s.pay ?? '',
      get: s.get,
      when: s.when,
      yes,
      ask,
      quote: s.quote,
      url: s.url,
      source: s.source ?? '',
      open: rule.closed == null && (months === null || (month >= months[0] && month <= months[1])),
      endsOn: months === null ? null : new Date(year, months[1], 0), // 신청을 받는 마지막 달의 말일
      loan: loanOf(s.loan),
      opens: strings(s.opens).map(parseDay),
      added: s.added == null ? null : parseDay(s.added),
    }));
  }
  return out;
}

// 다른 구에 있는 시설은 뒤로, 그다음은 묶음 순서.
export const compareSenior = (a, b) =>
  Number(a.elsewhere) - Number(b.elsewhere) || SENIOR_GROUPS.indexOf(a.group) - SENIOR_GROUPS.indexOf(b.group);
