// 지원 목록에 무엇을 어떤 차례로 보여줄지. (app/lib/ui/home/list_view.dart, detail/field_page.dart의 계산을 옮김)
import { inConflict } from './plan.js';
import { SUPPORT_FIELDS } from './result.js';
import { compareVerdict } from './support.js';
import { daysBetween } from './util.js';

const KEEP = 4; // 분야마다 먼저 보이는 수. 하나만 남을 때는 그냥 다 보인다.

// 추천 순서대로 분야마다: 지원(items), 대출(loans), 이사 할 일(todos), 접어 둘 것의 말(rest), 모두 한 분의 지원이면 그분(who)
export function sectionsOf(r) {
  const order = r.rank.map((x) => x.field);
  const loanOnly = SUPPORT_FIELDS.filter((f) => !order.includes(f) && r.loansOf(f).length);
  return [...order, ...loanOnly].map((field) => {
    const items = r.inField(field), loans = r.loansOf(field);
    const folded = items.length + loans.length > KEEP + 1;
    const same = items.length > 0 && items.every((x) => x.who === items[0].who);
    return { field, items, loans, todos: r.todosOf(field), who: same ? items[0].who : '', keep: KEEP, rest: folded ? restText(field, items.length - KEEP, loans) : '' };
  });
}

// 접어 둔 것의 수. 대출은 지원 건수에 넣지 않으므로 따로 센다.
function restText(field, more, loans) {
  const name = loans.every((x) => x.loan === 1) ? '대출' : '대출 등';
  return [more > 0 && `${more}${field === 'culture' ? '개' : '건'}`, loans.length > 0 && `${name} ${loans.length}건`].filter(Boolean).join(' · ');
}

export const loanTitle = (loans) => (loans.some((x) => x.loan === 2) ? '대출과 주택연금' : '갚아야 하는 돈 (대출)');

// 지금은 보여줄 것이 없는 분야. 대출만 있는 분야는 위에 나오므로 뺀다.
export const emptyFields = (r) => r.others.filter((f) => f !== 'closed' && !r.loansOf(f).length);

// 먼저 끝나는 것부터. 같은 날이면 맞아 보이는 것이 앞에 온다.
export const endingOrder = (r) => [...r.ending].sort((a, b) => a.endsOn - b.endsOn || compareVerdict(a, b));

// 마감된 지원. 지난해 열린 날이 곧 돌아올 것 같은 지원을 앞에 둔다. 열린 날을 모르면 맨 뒤.
export function closedOrder(r) {
  const again = (x) => Math.min(999, ...x.opens.map((d) => {
    const next = new Date(r.today.getFullYear(), d.getMonth(), d.getDate());
    if (next < r.today) next.setFullYear(next.getFullYear() + 1);
    return daysBetween(r.today, next);
  }));
  return [...r.closed].sort((a, b) => again(a) - again(b));
}

// 함께 받을 수 없는 지원들
export const conflictsOf = (x, r) => r.supports.filter((o) => inConflict(x, o));
