// "확인할 것"을 나눈다: 내가 답하면 사라지는 것과, 기관이나 회사에 물어봐야 하는 것.
// 설정의 어느 질문이 어느 글을 없애는지는 따로 적어 두지 않고, 답을 하나씩 넣어 본 결과로 찾는다. 자료가 바뀌어도 어긋나지 않는다.
import { detailGroups, isDone } from './detail.js';
import { UNKNOWN } from './more.js';
import { Result } from './result.js';
import { sayOptions } from './said.js';

// 이 질문에 할 수 있는 답을 하나씩 넣은 모습들
function tries(a, q) {
  if (q.kind === 'age') return [60, 65, 70, 75, 80, 90].map((age) => Object.assign(a.copy(), { parentAge: age }));
  return q.options.filter(([value]) => value !== UNKNOWN).map(([value]) => {
    const b = a.copy();
    if (q.kind === 'pick') b.choose(q.key, value);
    else b.toggleMore(q.key, value, q.many);
    return b;
  });
}

// 건강보험료는 참고로만 보여주는 답이고, 상황 고르기는 지원을 더하는 답이라 확인할 것을 없애지 않는다.
const canClear = (a, q) => q.kind !== 'premium' && q.kind !== 'extra' && (!isDone(a, q.key) || a.pick[q.key] === UNKNOWN);

// 설정의 질문 가운데 답하면 이 지원의 확인할 것이 사라지는 것들 [{ q, texts }].
// 안 맞는 답을 고르면 사라지지 않을 수 있다. 하나라도 사라지게 하는 답이 있으면 내가 답할 수 있는 것으로 본다.
function byQuestions(r, x, keep) {
  const { answers: a, catalog, today } = r;
  const gone = (b) => {
    const y = new Result(b, catalog, today, { keep }).find(x.id);
    return y && !y.hard ? x.ask.filter((t) => !y.ask.includes(t)) : []; // 없어지거나 어려워진 것은 확인이 끝난 것이 아니다.
  };
  const questions = (b) => detailGroups(b, catalog, today).flatMap((g) => g.questions);
  return questions(a).filter((q) => canClear(a, q)).map((q) => {
    const found = new Set(tries(a, q).flatMap((b) => {
      if (q.key !== 'people') return gone(b);
      // 가족 수를 고르면 그다음에 소득을 묻고, 그 답으로 사라진다.
      const next = questions(b).find((n) => n.key === 'monthly');
      return next ? tries(b, next).flatMap(gone) : [];
    }));
    return { q, texts: x.ask.filter((t) => found.has(t)) };
  }).filter(({ texts }) => texts.length);
}

// settings: 설정의 질문으로 답하는 것 [{ q, texts }], direct: 네, 아니요로 바로 답하는 것 [{ text, options }],
// others: 기관이나 회사에 물어볼 것 [글], know: 물을 것 없이 공고와 견주어 볼 것 [글]
export function splitAsks(r, x, keep = []) {
  // 이미 답했는데도 남은 것(안 맞음, 모름)은 기관에 물어볼 것이다.
  const said = new Set(x.said.map(({ text }) => text)), open = x.ask.some((t) => !said.has(t));
  const settings = open ? byQuestions(r, x, keep).map(({ q, texts }) => ({ q, texts: texts.filter((t) => !said.has(t)) })).filter(({ texts }) => texts.length) : [];
  const taken = new Set(settings.flatMap(({ texts }) => texts)), direct = [], others = [], know = [];
  for (const text of x.ask) {
    if (taken.has(text)) continue;
    const options = said.has(text) ? null : sayOptions(text);
    if (options) direct.push({ text, options });
    else if (said.has(text) || /확인하세요|물어보세요|문의|\?/.test(text)) others.push(text);
    else know.push(text);
  }
  return { settings, direct, others, know };
}
