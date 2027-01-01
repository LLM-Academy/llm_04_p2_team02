// 확인할 것 가운데 설정에서 묻지 않는 것에, 지원 화면에서 바로 답한 것. (예: 기초연금을 받고 있나요?)
// 답은 확인할 것의 글을 이름으로 둔다. 같은 글은 어느 지원에서나 한 번만 답하면 된다. 건강이나 소득에 관한 것이 많아 저장하지 않는다.
//   fit 조건에 맞음(확인할 것에서 뺀다), not 안 맞음, unsure 모름. 뒤의 둘은 확인할 것에 그대로 둔다.
// 글만 보고 한 답이라, 안 맞는다고 답해도 지원을 빼거나 "어려워 보여요"라고 하지 않고 기관에 확인하게 한다.

// 내가 답할 수 없는 것: 기관이 정하거나 회사가 아는 것
const OTHERS = /확인하세요|물어보세요|문의|공단이|구마다|회사가 (감면|선정)/;
// 말끝만으로는 "네"가 맞다는 뜻인지 헷갈리는 글의 버튼. [글의 한 부분, 맞을 때, 안 맞을 때]
const SPECIAL = [
  ['있으면 받을 수 없습니다', '없어요', '있어요'],
  ['10명보다 적나요', '없거나 10명보다 적어요', '10명 이상이에요'],
  ['1인 가구이고, 이 지원을 받은 적이 없나요', '혼자 살고, 받은 적 없어요', '아니에요'],
  ['6개월이 안 되지 않았나요', '해당하지 않아요', '해당해요'],
  ['쓰고 있지 않나요', '안 써요', '쓰고 있어요'],
  ['받고 있지 않나요', '안 받아요', '받고 있어요'],
  ['가입하지 않았나요', '가입 안 했어요', '가입했어요'],
  ['아닌가요', '아니에요', '맞아요'],
  ['아니었나요', '아니었어요', '맞았어요'],
  ['없나요', '없어요', '있어요'],
];

// 바로 답하는 버튼 [[값, 글]]. 네, 아니요로 답할 수 없으면 null.
export function sayOptions(text) {
  if (!text.includes('?') || text.startsWith('누구와') || OTHERS.test(text)) return null;
  const special = SPECIAL.find(([part]) => text.includes(part));
  if (!special && /않|아니/.test(text)) return null; // 처음 보는 말끝은 묻지 않는다.
  const [, fit, not] = special ?? ['', '네', '아니요'];
  return [['fit', fit], ['not', not], ['unsure', '잘 모르겠어요']];
}

const REST = '공고에 다른 조건이 더 있는지 확인하세요.';

// 답한 것을 지원 하나에 반영한다. x.said는 이 지원에서 답한 것들 [{ text, value }].
export function applySaid(x, said) {
  const mine = x.ask.filter((t) => said[t]).map((text) => ({ text, value: said[text] }));
  if (!mine.length) return x;
  let ask = x.ask.filter((t) => said[t] !== 'fit');
  // 고른 상황의 지원은 대상인지 가리지 않으므로, 모두 답해도 맞아 보인다고 하지 않는다.
  if (!ask.length && x.field === 'extra') ask = [REST];
  return Object.assign(x, { ask, said: mine, verdict: ask.length ? x.verdict : 'ok' });
}
