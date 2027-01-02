// AI를 쓰지 않는 검색. 조건에 맞는 정책을 골라 순서를 정한다.
export const MAX_RESULTS = 5;

export const todayInKorea = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

// 광주에 사는 사람이 받을 수 있는 정책만 남긴다. 구를 말했으면 다른 구 전용 정책은 뺀다.
function regionMatches(policy, district) {
  return policy.region.some((region) => {
    if (region === '전국' || region === '광주') return true;
    return district ? region === `광주 ${district}` : region.startsWith('광주 ');
  });
}

// 태어난 연도만 알면 올해 생일이 지났는지 몰라 만 나이가 둘 중 하나다. [적은 나이, 많은 나이]로 돌려준다.
export function agesOf({ age = null, birthYear = null }, today = todayInKorea()) {
  if (birthYear === null) return age === null ? null : [age, age];
  const older = Number(today.slice(0, 4)) - birthYear;
  return [Math.max(older - 1, 0), older];
}

export function isBirthYear(year, today = todayInKorea()) {
  const older = Number(today.slice(0, 4)) - year;
  return Number.isInteger(year) && older >= 0 && older < 120;
}

// 가능한 나이 중 하나라도 맞으면 남긴다.
function ageMatches(policy, ages) {
  if (ages === null || policy.ageStatus !== 'limited') return true;
  const [younger, older] = ages;
  return older >= (policy.ageMin ?? 0) && younger <= (policy.ageMax ?? Infinity);
}

const isOpen = (policy, today) => !policy.closed && !(policy.applyEnd && policy.applyEnd < today);

function unknownFields(policy) {
  return [
    policy.ageStatus === 'unknown' && '나이',
    policy.incomeStatus === 'unknown' && '소득',
    policy.applyStatus === 'unknown' && '신청 기간',
  ].filter(Boolean);
}

// 어르신, 신혼부부처럼 특별한 상황의 지원은 앱처럼 그 상황을 말했을 때만 보여준다. 부모님 지원을 물으면 부모님 지원만 보여준다.
// 본인이 60세가 넘으면 앱처럼 어르신 지원도 함께 찾는다.
export const PARENT = '부모님';
function fitsSituation(policy, tags, situations, ages) {
  if (!tags.length) return !policy.tags.some((tag) => situations.includes(tag));
  if (tags.includes(PARENT)) return policy.tags.includes(PARENT);
  const [first] = policy.tags;
  if (first === PARENT && ages && ages.at(-1) >= 60) return true;
  return !situations.includes(first) || tags.includes(first);
}

// 질문에 이름이 나온 지원을 앞에 둔다. 예: "틀니 지원 있나요?" → 틀니·임플란트 건강보험
const COMMON = ['지원', '청년', '광주', '정책', '혜택', '사업', '대출', '신청'];
const wordsOf = (message) => (message.match(/[가-힣A-Za-z0-9]{2,}/g) ?? []).filter((word) => !COMMON.includes(word));

// policies는 정책 목록이거나, 나이와 구를 받아 목록을 돌려주는 함수다. 앱의 지원(app)은 앱의 규칙이 나이와 접수를 이미 판정했다.
export function search(policies, { district = null, age = null, birthYear = null, tags = [] }, today = todayInKorea(), situations = [], message = '') {
  const ages = agesOf({ age, birthYear }, today), words = wordsOf(message);
  const found = (typeof policies === 'function' ? policies({ ages, district }, today) : policies)
    .filter((policy) => policy.app || regionMatches(policy, district))
    .filter((policy) => policy.app || ageMatches(policy, ages))
    .filter((policy) => policy.app || isOpen(policy, today))
    .filter((policy) => fitsSituation(policy, tags, situations, ages))
    .map((policy) => ({
      policy,
      matchedTags: policy.tags.filter((tag) => tags.includes(tag)),
      // 대출을 찾은 것이 아니면 갚아야 하는 대출은 앱처럼 뒤로 보낸다.
      loan: policy.tags.includes('대출') && !tags.includes('대출'),
      named: words.some((word) => policy.title.includes(word)),
      local: !policy.region.includes('전국'),
      unknown: unknownFields(policy),
      // 구를 말하지 않았는데 구 전용 정책이면 화면에 알려준다.
      onlyFor: !district && policy.region.every((region) => region.includes(' ')) ? policy.region.join(', ') : null,
    }))
    .filter(({ matchedTags }) => tags.length === 0 || matchedTags.length > 0)
    .sort((a, b) =>
      b.matchedTags.length - a.matchedTags.length ||
      Number(a.loan) - Number(b.loan) ||
      Number(b.named) - Number(a.named) ||
      Number(Boolean(a.policy.status)) - Number(Boolean(b.policy.status)) || // 지금 신청할 수 있는 것을 앞에
      Number(b.local) - Number(a.local) ||
      a.unknown.length - b.unknown.length ||
      a.policy.id.localeCompare(b.policy.id, 'ko', { numeric: true }));
  return { total: found.length, items: found.slice(0, MAX_RESULTS), more: found.slice(MAX_RESULTS) };
}
