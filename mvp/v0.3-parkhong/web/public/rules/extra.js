// "더 찾아볼 혜택이 있어요?"에서 고른 묶음. (app/lib/domain/extra_rules.dart를 옮김)
// 팀 표의 줄을 그대로 보여주고, 대상인지는 가리지 않는다. 결혼한 지 몇 년인지, 소득이 얼마인지는 묻지 않으므로
// 모두 "확인이 필요해요"로 둔다. 이미 아는 것(사는 구, 나이)과 어긋나는 것만 뺀다.
import { Support, loanOf } from './support.js';
import { daysBetween, parseDay, strings } from './util.js';

// 고르는 말, 결과에 적는 묶음 이름, 그림. 이 차례로 보여준다.
export const EXTRA_GROUPS = {
  marry: { ask: '결혼했어요', name: '결혼·신혼', icon: 'ring' },
  multi: { ask: '', name: '다문화 가족', icon: 'people' }, // 가족 화면에서 고름
  school: { ask: '대학생이에요', name: '학자금·교육', icon: 'cap' },
  army: { ask: '군대에 가요 · 다녀왔어요', name: '군 복무', icon: 'flag' },
  caring: { ask: '아픈 가족을 돌봐요', name: '가족돌봄 청년', icon: 'care' },
  disability: { ask: '장애가 있어요', name: '장애', icon: 'wheel' },
  fraud: { ask: '전세사기를 당했어요', name: '전세사기·보증금', icon: 'home' },
  mind: { ask: '몸이나 마음이 힘들어요', name: '건강·마음건강', icon: 'health' },
  startup: { ask: '창업하고 싶어요', name: '창업', icon: 'rocket' },
  farm: { ask: '농사를 지어요', name: '농어촌', icon: 'leaf' },
};

// "더 고르기"에 보일 칸. 가족 화면에서 고르는 것은 빼서 같은 것을 두 번 묻지 않는다.
export const extraChoices = (a) =>
  Object.keys(EXTRA_GROUPS).filter((key) => EXTRA_GROUPS[key].ask && !(key === 'marry' && a.has('wed')));

// "더 고르기"와 가족 화면에서 고른 묶음.
export const groupsOf = (a) => new Set([...a.extra, ...(a.has('wed') ? ['marry'] : []), ...(a.has('multi') ? ['multi'] : [])]);

const agesText = (min, max) => (min === null ? `${max}세 이하` : max === null ? `${min}세 이상` : `${min}~${max}세`);

// 팀원이 공고를 직접 열어 보지 못했으면 그 말. 다 확인했으면 빈 글.
const readText = (read) => ({ all: '', part: '일부만 공고로 확인한 내용이에요.' })[read] ?? '공고는 아직 직접 열어 보지 않은 내용이에요.';

// 오늘 신청을 받는지, 앞으로 열리는지, 언제 끝나는지. 접수 기간이 적혀 있으면 날짜에 맞춰 저절로 바뀐다.
// unsureFrom은 지난해 안내만 있는 지원에서, 접수 중인지 알 수 없게 되는 날. 그날부터 unclear로 둔다.
export function extraState(s, today) {
  if (s.unsureFrom && daysBetween(parseDay(s.unsureFrom), today) >= 0) return { open: false, soon: false, end: null, unclear: true };
  const windows = (s.windows ?? []).map(([from, to]) => ({ from: from && parseDay(from), to: to && parseDay(to) }));
  if (!windows.length) return { open: s.state === 'open', soon: s.state === 'soon', end: null };
  const now = windows.find(({ from, to }) => (!from || daysBetween(from, today) >= 0) && (!to || daysBetween(today, to) >= 0));
  if (now) return { open: true, soon: false, end: now.to ?? null };
  return { open: false, soon: windows.some(({ from }) => from && daysBetween(today, from) > 0), end: null };
}

// 고른 묶음의 혜택. keep은 이미 내 계획에 담은 것의 번호로, 묶음을 고르지 않았어도 남긴다.
export function extraSupports(catalog, a, today, keep = new Set()) {
  const out = [], groups = groupsOf(a);
  for (const [group, { name }] of Object.entries(EXTRA_GROUPS)) {
    for (const s of catalog.extra) {
      const id = `x${s.id}`, kept = keep.has(id);
      if (s.group !== group || (!groups.has(group) && !kept)) continue;
      const min = s.min ?? null, max = s.max ?? null;
      const rightGu = s.gu == null || s.gu === a.gu, rightAge = a.age >= (min ?? 0) && a.age <= (max ?? 200);
      if ((!rightGu || !rightAge) && !kept) continue;
      const { open, soon, end, unclear = false } = extraState(s, today), ask = strings(s.ask);
      out.push(new Support({
        id,
        field: 'extra',
        group: name,
        name: s.name,
        short: s.short,
        icon: s.icon,
        verdict: 'check',
        get: s.get,
        when: s.when,
        url: s.url,
        quote: s.quote ?? '',
        source: s.level ?? '',
        yes: [
          s.gu != null && rightGu && `${s.gu}에서 하는 혜택입니다.`,
          (min !== null || max !== null) && rightAge && `나이가 ${agesText(min, max)}에 들어갑니다.`,
        ].filter(Boolean),
        ask: ask.length ? ask : ['공식 안내에서 대상과 조건을 확인하세요.'],
        open,
        soon,
        unclear,
        endsOn: end,
        opens: strings(s.opens).map(parseDay),
        loan: loanOf(s.loan),
        conflict: s.conflict == null ? '' : `x${s.conflict}`,
        note: readText(s.read),
      }));
    }
  }
  // 지금 신청하는 것을 앞에, 아직 열리지 않았거나 접수 중인지 모르는 것을 뒤에
  return out.sort((x, y) => Number(y.open) - Number(x.open));
}
