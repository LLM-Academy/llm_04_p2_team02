// 챗봇1이 뽑은 조건을 모아 되묻거나 검색한다.
import { DISTRICTS } from './extract.js';
import { PARENT, isBirthYear, search } from './search.js';

export const QUESTIONS = {
  tags: '어떤 지원을 찾으세요? 예: 월세, 취업, 대출, 교통비',
  age: '나이를 알려주시면 맞는 정책만 다시 골라드릴게요. 만 나이로 몇 살인가요?',
};

const NOTICE = '저는 광주광역시 청년 정책을 찾아 주는 챗봇이에요. 나이와 필요한 지원을 알려주세요. 예: "북구 사는 27살인데 월세 지원 있어?"';
const OUTSIDE = '지금은 광주광역시에 살거나 광주로 이사 올 분이 받을 수 있는 정책만 찾아드려요. 다른 지역 정책은 온통청년(youthcenter.go.kr)에서 찾아보세요.';
const CHECK = '조건이 맞을 수 있는 정책이에요. 실제로 받을 수 있는지는 공식 페이지에서 꼭 확인하세요.';
const NO_AGE = '괜찮아요. 위 목록에서 나이 조건을 직접 확인해 주세요. 다른 지원이 궁금하면 이어서 물어보세요.';
const NOTHING = '조건에 맞는 정책을 찾지 못했어요. 찾는 지원을 바꿔서 물어봐 주세요.';

// AI를 부르지 못했을 때 이유에 맞게 안내한다.
export function failText({ status, daily }) {
  if (status === 429 && daily) return '오늘 무료로 쓸 수 있는 질문 수를 모두 썼어요. 한국 시간 오후 5시쯤 다시 쓸 수 있어요. 첫 화면의 예시 질문은 지금도 볼 수 있어요.';
  if (status === 429) return '짧은 시간에 질문이 많이 들어왔어요. 1분 뒤에 다시 보내 주세요.';
  return 'AI 서버가 붐벼 답을 받지 못했어요. 잠시 뒤 다시 보내 주세요.';
}

export const newState = () => ({ district: null, age: null, birthYear: null, tags: [], asked: [], lastAsked: null });

// 브라우저가 보내온 조건은 믿지 않고 쓸 수 있는 값만 남긴다.
export function cleanState(input, tagNames) {
  const slots = Object.keys(QUESTIONS);
  return {
    district: DISTRICTS.includes(input?.district) ? input.district : null,
    age: Number.isInteger(input?.age) && input.age > 0 && input.age < 120 ? input.age : null,
    birthYear: isBirthYear(input?.birthYear) ? input.birthYear : null,
    tags: Array.isArray(input?.tags) ? input.tags.filter((tag) => tagNames.includes(tag)) : [],
    asked: Array.isArray(input?.asked) ? input.asked.filter((slot) => slots.includes(slot)) : [],
    lastAsked: slots.includes(input?.lastAsked) ? input.lastAsked : null,
  };
}

export function reply(found, state, policies, today, situations, message) {
  const next = { ...state, asked: [...state.asked], lastAsked: null };
  if (found.elsewhere) return { type: 'notice', text: OUTSIDE, state };
  const hasNew = found.district || found.age !== null || found.birthYear || found.tags.length > 0;
  if (!found.onTopic && !hasNew && !found.declined) {
    return { type: 'notice', text: NOTICE, state };
  }

  // 결과를 이미 보여준 뒤라서, 나이를 말하지 않겠다고 하면 같은 목록을 다시 보여주지 않는다.
  if (found.declined && !hasNew && state.lastAsked === 'age') return { type: 'notice', text: NO_AGE, state: next };

  if (found.district) next.district = found.district;
  // 나이와 태어난 연도는 마지막에 말한 것 하나만 쓴다. 함께 있으면 AI가 계산한 나이일 수 있어 연도를 쓴다.
  if (isBirthYear(found.birthYear, today)) Object.assign(next, { birthYear: found.birthYear, age: null });
  else if (found.age !== null && found.age > 0 && found.age < 120) Object.assign(next, { age: found.age, birthYear: null });
  if (found.tags.length) next.tags = found.tags;

  if (!next.tags.length && !next.asked.includes('tags') && !found.declined) {
    next.asked.push('tags');
    next.lastAsked = 'tags';
    return { type: 'ask', slot: 'tags', text: QUESTIONS.tags, state: next };
  }

  const result = search(policies, next, today, situations, message);
  next.asked = next.asked.filter((slot) => slot !== 'tags');
  // 나이를 몰라도 결과를 먼저 보여주고, 나이는 그 뒤에 한 번만 묻는다. 부모님 지원을 물으면 본인 나이는 묻지 않는다.
  const askAge = result.total > 0 && !next.tags.includes(PARENT) && next.age === null && next.birthYear === null && !next.asked.includes('age') && !found.declined;
  if (askAge) {
    next.asked.push('age');
    next.lastAsked = 'age';
  }
  return {
    type: 'results',
    text: result.total ? CHECK : NOTHING,
    ...result,
    followUp: askAge ? QUESTIONS.age : null,
    state: next,
  };
}
