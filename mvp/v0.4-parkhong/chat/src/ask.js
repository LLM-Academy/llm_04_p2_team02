// 질문 한 번을 처리한다: 챗봇1 → 되묻기 또는 검색.
import { EXTRACT_THINKING, MODELS } from '../config/models.js';
// 화면의 예시 질문은 미리 뽑아 둔 조건을 써서 AI를 부르지 않는다.
import presets from '../config/presets.json' with { type: 'json' };
import tagConfig from '../config/tags.json' with { type: 'json' };
import { findPolicies } from './app.js';
import { remember } from './cache.js';
import { QUESTIONS, reply } from './chat.js';
import { EXTRACT_SYSTEM, buildExtractPrompt, extractSchema } from './extract.js';
import { askJson } from './gemini.js';

export const tagNames = Object.keys(tagConfig.tags);
const schema = extractSchema(tagNames);

const extract = remember((message, lastAsked) => askJson({
  model: MODELS.extract,
  system: EXTRACT_SYSTEM,
  prompt: buildExtractPrompt(message, QUESTIONS[lastAsked], tagConfig),
  schema,
  apiKey: process.env.GEMINI_API_KEY,
  thinkingLevel: EXTRACT_THINKING,
  // 사용자가 기다리므로 오래 끌지 않는다. 한도 초과는 기다려도 바로 풀리지 않아 다시 시도하지 않는다.
  maxTries: 2,
  timeoutMs: 15_000,
  retryOnLimit: false,
}), presets);

// AI를 새로 불러야 하는 질문인지 알려준다.
export const needsAi = (message, state) => !extract.knows(message, state.lastAsked);

export async function ask(message, state, today) {
  const found = await extract(message, state.lastAsked);
  return { found, ...reply(found, state, findPolicies, today, tagConfig.situations, message) };
}
