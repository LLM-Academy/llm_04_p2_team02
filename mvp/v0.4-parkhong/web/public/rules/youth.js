// 청년·정착 지원의 판정 규칙. AI가 아니라 정해진 규칙이다. (app/lib/domain/youth_rules.dart를 옮김)
import { applyMore } from './more.js';
import { applyTraining } from './training.js';
import { Support, loanOf } from './support.js';
import { addDays, comma, daysBetween, parseDay, strings, weekday } from './util.js';

// 전세보증금반환보증 보증료 지원(6번)은 공고에 나이 아래쪽 제한이 없지만, 서비스 대상(19~39세)보다 어린 사람에게는 권하지 않는다.
const ADULT_ONLY = new Set([6]);

const JOB_TEXT = { work: '회사에 다니는 사람', seek: '일자리를 찾는 사람', student: '학생', self: '자영업자·프리랜서' };

const medianAsk = (max) => `가구 소득이 중위소득 ${max}% 이하인가요?`;

// 지원 한 건을 판정한다. 맞지 않는 이유(no)가 하나라도 있으면 목록에서 뺀다.
// u: age, gu, stage(이사 단계 0~3, 이사와 상관없으면 null), here(이미 광주에 사는지), workGu, company, income, rent, house, wed(결혼했거나 곧 결혼하는지), newly(혼인신고한 지 7년이 안 됐는지, 모르면 null)
export function judgeYouth(s, u, { job, moved }) {
  const yes = [], ask = [], no = [];

  // 범위로 받은 값(예: 3600-5000)이 상한 안인지 비교
  const under = (range, max, okText, askText, noText) => {
    const [low, high] = range.split('-').map(Number);
    if (high <= max) yes.push(okText);
    else if (low >= max) no.push(noText);
    else ask.push(askText);
  };

  if (s.never) no.push(s.never);

  if (s.age) {
    const [from, to] = s.age, range = `${from}~${to}세`;
    if (u.age >= from && u.age <= to) {
      if ((s.age39 === 1 && u.age === 39) || s.ageCheck?.includes(u.age)) ask.push(`만 ${u.age}세도 되는지 공고에서 확인하세요.`);
      else if (s.age19 === 1 && u.age === 19) ask.push('공고에 적힌 출생일 범위에 들어가는지 확인하세요.');
      else yes.push(`나이가 ${range}에 들어갑니다.`);
    } else if (s.ageAsk && u.age > to && u.age <= s.ageAsk[0]) {
      ask.push(s.ageAsk[1]); // 특별한 경우에만 나이를 늘려 주는 지원
    } else if (s.military === 1 && u.age > to && u.age <= to + 6) {
      ask.push(`${range} 대상이지만 군 복무 기간(최대 6년)을 빼 줍니다. 해당하나요?`);
    } else if (s.age18 === 1 && u.age === 18) {
      ask.push('18세는 고교 졸업생이면 가능합니다. 해당하나요?');
    } else {
      no.push(`나이가 ${range}에 들어가지 않습니다.`);
    }
  }

  const gu = s.gu ?? null;
  const place = gu ?? (s.live === 1 ? '광주' : null);
  if (gu !== null && gu !== u.gu) {
    if (s.guAsk) ask.push(s.guAsk);
    else no.push(`${gu}에 사는 사람만 받을 수 있습니다.`);
  } else if (place !== null) {
    if (moved) yes.push(`${place}에 살고 있습니다.`);
    else ask.push(s.beforeAsk ?? `${place}로 이사하고 전입신고를 한 뒤 신청할 수 있는지 확인하세요.`);
  }

  if (s.job) {
    if (s.job.includes(job)) yes.push(`${JOB_TEXT[job]}을 위한 지원입니다.`);
    else if (strings(s.jobAsk).includes(job)) ask.push('학생도 받을 수 있는지 공고에서 확인하세요.');
    else no.push(`${s.job.map((j) => JOB_TEXT[j]).join(', ')}만 받을 수 있습니다.`);
  }
  const company = u.company ?? 'unknown';
  if (s.sme === 1 && job === 'work') {
    if (company === 'sme') yes.push('중소기업에 다닙니다.');
    else if (company === 'big') no.push('중소기업에 다니는 사람만 받을 수 있습니다.');
    else ask.push('회사가 중소기업인가요?');
  }
  if (job === 'work' && s.askCompany?.[company]) ask.push(s.askCompany[company]);
  if (s.askJob?.[job]) ask.push(s.askJob[job]);
  if (s.askOver && u.age > s.askOver[0]) ask.push(s.askOver[1]);

  // 소득이 없는 구직자·학생은 본인 소득 상한을 따지지 않음
  if (s.income != null && (job === 'work' || job === 'self')) {
    // 청년(19~39세)이 아닌 사람과 신혼부부는 기준이 다른 지원이 있다. (보증료 지원)
    const base = u.age >= 19 && u.age <= 39 ? s.income : s.incomeOther ?? s.income;
    const max = u.newly ? s.incomeWed ?? base : base, limit = `${comma(max)}만 원`;
    const income = u.income ?? '0-99999', [low, high] = income.split('-').map(Number), wed = u.wed && u.newly == null ? s.incomeWed ?? null : null;
    if (wed !== null && high > max && low < wed) {
      ask.push(`${low >= max ? '' : `연소득이 ${limit} 이하인가요? `}혼인신고한 지 7년이 안 된 신혼부부는 연소득 ${comma(wed)}만 원까지 됩니다.${low >= max ? ' 해당하나요?' : ''}`);
    } else under(income, max, `연소득이 ${limit} 이하입니다.`, `연소득이 ${limit} 이하인가요?`, `연소득이 ${limit}을 넘습니다.`);
  }
  // 가구 중위소득은 먼저 확인할 것으로 두고, 답이 있으면 youthSupports에서 고친다.
  if (s.med != null) under('0-999', s.med, `가구 소득이 중위소득 ${s.med}% 이하입니다.`, medianAsk(s.med), `가구 소득이 중위소득 ${s.med}%를 넘습니다.`);
  if (s.noHouse === 1) {
    if ((u.house ?? 'no') === 'no') yes.push('무주택자입니다.');
    else no.push('집이 없는 사람만 받을 수 있습니다.');
  }
  const rent = u.rent ?? 'unknown';
  if (s.rentNo?.[rent]) no.push(s.rentNo[rent]);
  if (s.rentAsk?.[rent]) ask.push(s.rentAsk[rent]);
  ask.push(...strings(s.ask));

  return { yes, ask, no };
}

// 마지막으로 이용할 수 있는 날. 정해진 요일에만 하는 지원은 사업이 끝나는 날까지의 마지막 그 요일이다.
export function lastDayOf(s) {
  if (s.end == null) return null;
  const end = parseDay(s.end);
  return s.weekday == null ? end : addDays(end, -((weekday(end) - s.weekday + 7) % 7));
}

// 지금 신청을 받는지. 사업이 끝나는 날이 지나면 저절로 닫힌다. 시간이 정해진 지원은 마지막 날 그 시간이 지나면 닫힌다.
export function isYouthOpen(s, now) {
  const last = lastDayOf(s);
  if (last) {
    const left = daysBetween(now, last), until = /~(\d+)시/.exec(s.hours ?? '')?.[1];
    if (left < 0 || (left === 0 && until !== undefined && now.getHours() >= Number(until))) return false;
  }
  return s.state === 'open' || s.state === 'always';
}

// more는 "몇 가지 더"의 답과 부모님과 따로 사는지. within은 가구 소득이 중위소득의 몇 % 안인지(모르면 null).
export function youthSupports(catalog, u, now, { more = {}, within = () => null } = {}) {
  const job = u.job === 'rest' ? 'seek' : u.job;
  const out = [];
  for (const s of catalog.youth) {
    if (ADULT_ONLY.has(s.id) && u.age < 19) continue;
    // 이미 광주에 살면 구를 옮겨도 광주 거주는 맞음
    const moved = (u.here && s.live === 1 && s.gu == null) || (u.stage ?? 3) !== 0;
    let { yes, ask, no } = judgeYouth(s, u, { job, moved });
    if (no.length) continue;
    if (s.id === 11 && u.gu !== '북구' && u.workGu) {
      // 11번은 북구에 살거나 북구에서 일해야 함
      if (u.workGu !== '북구') continue;
      yes = [...yes, '북구에서 일합니다.'];
      ask = ask.filter((t) => t !== s.guAsk);
    }
    if (u.job === 'rest' && s.job) {
      yes = yes.filter((t) => !t.startsWith('일자리를 찾는 사람'));
      ask = [...ask, '일자리를 찾고 있나요?'];
    }
    if (u.house == null && yes.includes('무주택자입니다.')) {
      // 묻지 않은 것은 맞다고 하지 않음
      yes = yes.filter((t) => t !== '무주택자입니다.');
      ask = [...ask, '내 이름으로 된 집이 없나요?'];
    }
    let hard;
    ({ yes, ask, hard } = applyMore(s, more, { yes, ask }));
    const trained = applyTraining(s, more, { yes, ask });
    ({ yes, ask } = trained);
    hard ||= trained.hard;
    if (s.med != null) {
      const question = medianAsk(s.med), fits = within(s.med);
      if (fits === true) {
        yes = [...yes, `가구 소득이 중위소득 ${s.med}% 이하로 보입니다.`];
        ask = ask.filter((t) => t !== question);
      } else if (fits === false && s.medSoft === 1) {
        // 재산이나 공제까지 셈하는 지원
        ask = ask.map((t) => (t === question ? `가구 소득이 중위소득 ${s.med}%를 넘어 보입니다. 공고의 계산법으로는 다를 수 있으니 확인하세요.` : t));
      } else if (fits === false && !hard) {
        hard = `가구 소득이 중위소득 ${s.med}%를 넘어 보여요.`;
      }
    }
    out.push(new Support({
      id: `a${s.id}`,
      hard,
      unclear: s.state === 'ask',
      field: s.field,
      name: s.name,
      short: s.short,
      icon: s.icon,
      verdict: ask.length ? 'check' : 'ok',
      get: s.get,
      when: s.when,
      yes,
      ask,
      quote: s.quote ?? '',
      url: s.url,
      source: s.level ?? '',
      tag: s.tag ?? '',
      fund: s.fund ?? '',
      open: isYouthOpen(s, now),
      endsOn: lastDayOf(s),
      hours: s.hours ?? '',
      loan: loanOf(s.loan),
      opens: strings(s.opens).map(parseDay),
      added: s.added == null ? null : parseDay(s.added),
      conflict: s.conflict == null ? '' : `a${s.conflict}`,
    }));
  }
  return out;
}
