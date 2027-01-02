// 추천: 먼저 볼 지원 세 건과 이유, 조심할 것, 먼저 확인할 것. (app/lib/domain/review.dart를 옮김)
// 대상인지는 이미 규칙이 판정했다. 여기서는 순서와 설명만 다루고, 판정과 금액은 바꾸지 않는다.
// 조심할 것과 확인할 것은 늘 규칙으로 만들고, AI는 먼저 볼 세 건의 순서와 이유만 맡는다.
import { conflictText, conflictsIn } from './plan.js';
import { daysBetween, isoDate, monthDay } from './util.js';

const FIRST_COUNT = 3;

// 돌려주는 모양: byAi(AI가 골랐는지. 화면에는 이때만 AI라고 적는다), first [{ item, reason }], cautions [글], clashes [함께 받을 수 없는 짝], questions [{ item, text, more }]
const review = (r, first, byAi) => ({
  byAi,
  first,
  cautions: cautionsOf(r),
  clashes: clashesOf(r),
  questions: first.filter(({ item }) => item.ask.length).map(({ item }) => ({ item, text: item.ask[0], more: item.ask.length - 1 })),
});

// skip은 이미 받은 지원처럼 다시 추천하지 않을 것
export const reviewByRules = (r, skip = []) => review(r, pickFirst(r, new Set(skip)), false);

// 분야의 추천 점수에, 조건이 맞는지와 곧 끝나는지를 더해 고른다. 한 분야만 나오지 않게 이미 고른 분야는 점수를 낮춘다.
export function pickFirst(r, skip = new Set(), count = FIRST_COUNT) {
  const weight = new Map(r.rank.map((x) => [x.field, x.weight])), used = {};
  const left = r.rank.filter((x) => x.field !== 'culture').flatMap((x) => r.inField(x.field)).filter((x) => x.open && !skip.has(x.id));
  const score = (x) => weight.get(x.field) + (x.verdict === 'ok' ? 20 : 0) + (x.endsSoon(r.today) ? 15 : 0) - (x.elsewhere ? 30 : 0) - x.ask.length * 2 - (used[x.field] ?? 0) * 25;
  const first = [];
  while (first.length < count && left.length) {
    const best = left.reduce((a, b) => (score(b) > score(a) ? b : a)); // 같으면 앞의 것
    left.splice(left.indexOf(best), 1);
    used[best.field] = (used[best.field] ?? 0) + 1;
    first.push({ item: best, reason: reasonOf(r, best) });
  }
  return first;
}

function reasonOf(r, x) {
  const field = r.rank.find((f) => f.field === x.field);
  return [
    x.endsSoon(r.today) && `${x.endsText(r.today)}.`,
    field.bySituation ? `${field.why} 골랐어요.` : field.picked && '중요하다고 고른 분야예요.',
    x.verdict === 'ok' ? '고른 조건은 모두 맞아 보여요.' : `확인할 것이 ${x.ask.length}가지 있어요.`,
  ].filter(Boolean).join(' ');
}

// 조심하라고 알릴 짝. 대출은 지원과 따로 두므로, 대출이 낀 짝은 그 지원의 화면에서만 알려 준다.
const clashesOf = (r) => conflictsIn(r.supports.filter((x) => !x.hard && !x.aside)).filter(([a, b]) => a.open || b.open);

function cautionsOf(r) {
  const loans = r.supports.filter((x) => x.open && x.aside && !x.hard);
  return [
    ...clashesOf(r).map(([a, b]) => conflictText(a, b)),
    r.ending.length > 0 && `${r.endingTitle.replace('끝나는 지원', '끝나는 지원이')} ${r.ending.length}건 있어요.`,
    loans.length > 0 && `${loans.some((x) => x.loan === 2) ? '대출과 주택연금' : '갚아야 하는 대출'} ${loans.length}건은 지원금이 아니라서 따로 두었어요.`,
  ].filter(Boolean);
}

// ── AI에 보내는 내용 ──

// 문화는 행사라서, "상황별 혜택"은 장애나 건강 같은 형편이 드러나서 통째로 뺀다.
const UNSENT = ['culture', 'extra'];

// 이용자가 직접 고른 상황 가운데 보내는 것: 표시(서버가 아는 것)와 [화면에 적는 글, 이유에서 그 상황을 말하는 낱말]
// 한부모, 장애, 건강, 임신, 전세사기, 다문화는 민감해서 보내지 않는다. 더할 때는 서버(app/server/src/review.js)와 함께 고친다.
export const SITUATIONS = {
  work: ['직장에 다녀요', /직장|회사/], self: ['가게를 해요', /가게|사장/], seek: ['구직 중', /구직|일자리를 (찾|구)|취업을? 준비/],
  student: ['학생', /학생|학업/], rest: ['쉬는 중', /쉬는 동안/],
  moving: ['곧 이사해요', /이사/], moved: ['최근에 이사했어요', /이사/],
  kid: ['아이를 키워요', /아이|육아|자녀/], parent: ['부모님을 모셔요', /부모님/],
};
export const situationsOf = (a) => [
  a.jobNow,
  a.stage !== null && (a.stage === 0 ? 'moving' : 'moved'),
  a.has('kid') && 'kid',
  a.has('parent') && 'parent',
].filter((key) => key && Object.hasOwn(SITUATIONS, key));

// 이름 없이 나이대, 구, 고른 상황, 지원 목록만 보낸다. 부모님과 아이의 나이, 누구를 위한 지원인지는 보내지 않는다.
// 맞는 조건과 확인할 것의 문장에는 정확한 나이나 형편이 드러날 수 있어(예: 만 39세도 되는지) 개수만 보낸다.
export function aiRequest(r) {
  const fields = r.rank.map((x) => x.field).filter((f) => !UNSENT.includes(f));
  return {
    ageBand: ageBand(r.answers),
    gu: r.answers.gu,
    today: isoDate(r.today),
    fields,
    situations: situationsOf(r.answers),
    supports: fields.flatMap((f) => r.inField(f)).map((x) => ({
      id: x.id, field: x.field, name: x.name, get: x.get, when: x.when, verdict: x.verdict, askCount: x.ask.length,
      ...(x.endsSoon(r.today) && { endsOn: isoDate(x.endsOn) }),
    })),
  };
}
export const ageBand = (a) => `${Math.floor(a.age / 10) * 10}대`;

// ── AI의 답 검사 ──

const CONFIRMING = /받을 수 있|받으실 수|받게 됩|대상입니다|대상이에요|대상이 맞|자격이 됩|자격이 돼|받게 [돼되]|받아요|받습니다|받는데|조건[이에] ?맞(아서|아요|으니|습니다)|확정|보장|무조건|틀림없|https?:|www\./;
const ENDING = /끝나|끝납|마감|마지막|서둘러|서두르/;
const FITTING = /조건[이에은] ?(모두 |다 |잘 )?맞아 보/;
const PHONE = /전화|\d{3,4}-\d{4}/;
const TOMORROW = /내일(?!배움|채움)/;
// 숫자를 한글로 써서 틀린 금액을 말한 적이 있고, "일자리 분야에서 도움이 돼요"는 어느 지원에나 쓸 수 있는 말이다.
// "바우처를 내일 끝나요"처럼 말이 되지 않는 문장도 거른다.
const UNWANTED = /[십백천만억] ?원|퍼센트|분야|급하지 않|일정으로|[을를] (오늘|내일|곧) 끝/;

// 이유가 끝나는 날이나 조건을 자료와 다르게 말하는지. AI가 실제로 틀린 적이 있어 따로 본다.
function wrongFact(x, reason, today) {
  const left = x.endsSoon(today) ? daysBetween(today, x.endsOn) : null;
  return (ENDING.test(reason) && left === null)
    || (reason.includes('오늘') && left !== 0)
    || (TOMORROW.test(reason) && left !== 1)
    || (FITTING.test(reason) && x.verdict !== 'ok')
    || (reason.includes('전화') && !PHONE.test(x.when));
}

// 이유가 고르지 않은 상황을 짐작하거나, 상황을 까닭으로 지원된다고 하는지
const ENTITLED = /(라서|이니까|이시니|이니|해서|아서|어서) .{0,12}(지원돼|해당돼|해당해|더 (줘|주|보태|지원))/;
const HIDDEN = /한부모|혼자 (아이|키우)|어머니|아버지|할머니|할아버지/;
function wrongSituation(x, reason, a) {
  const own = situationsOf(a).map((key) => SITUATIONS[key][1].source), source = `${x.name} ${x.get}`;
  return HIDDEN.test(reason) || ENTITLED.test(reason)
    || Object.values(SITUATIONS).some(([, word]) => word.test(reason) && !word.test(source) && !own.includes(word.source));
}

const numbersIn = (text) => (text.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]/g, ''));

// 답의 모양: { first: [{ id: 'a10', reason: '…' }] }. 하나라도 어긋나면 null이고, 그때는 규칙이 고른 것을 그대로 쓴다.
export function reviewByAi(r, answer) {
  const list = answer?.first;
  if (!Array.isArray(list) || list.length === 0 || list.length > FIRST_COUNT) return null;
  const known = new Map(r.now.filter((x) => x.field).map((x) => [x.id, x])), first = [];
  for (const entry of list) {
    const item = known.get(entry?.id), reason = entry?.reason;
    if (!item || typeof reason !== 'string') return null;
    known.delete(item.id); // 두 번 나오면 걸린다
    const text = reason.trim();
    if (!text || text.length > 80 || CONFIRMING.test(text) || UNWANTED.test(text) || wrongFact(item, text, r.today) || wrongSituation(item, text, r.answers)) return null;
    // 자료에 없는 금액이나 날짜를 지어내지 않았는지
    const facts = numbersIn([item.name, item.get, item.when, item.amount, item.fund, ...item.ask, item.endsOn ? monthDay(item.endsOn) : ''].join(' '));
    if (!numbersIn(text).every((n) => facts.includes(n))) return null;
    first.push({ item, reason: text });
  }
  return review(r, first, true);
}
