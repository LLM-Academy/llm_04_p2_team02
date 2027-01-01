// 정책에 태그를 붙인다. 하나 끝날 때마다 저장하므로 멈춰도 다시 실행하면 이어서 한다.
// 전부 다시 하려면: npm run classify -- --all / 일부만: npm run classify -- P001 P003
import { readFile, rename, writeFile } from 'node:fs/promises';
import { CLASSIFY_THINKING, CONCURRENCY, MODELS, REQUEST_INTERVAL_MS } from '../config/models.js';
import { SYSTEM, buildPrompt, buildSchema } from '../src/classify.js';
import { applyCorrection } from '../src/correct.js';
import { askJson, sleep } from '../src/gemini.js';
import { applyResult } from '../src/validate.js';

const FILE = new URL('../data/policies.json', import.meta.url);
const SOURCE_FILE = new URL('../data/policies.source.json', import.meta.url);
const CORRECTIONS_FILE = new URL('../data/corrections.json', import.meta.url);
const TAGS_FILE = new URL('../config/tags.json', import.meta.url);
const readJson = async (url) => JSON.parse(await readFile(url, 'utf8'));

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('.env에 GEMINI_API_KEY가 없습니다. https://aistudio.google.com/apikey 에서 만들어 넣어 주세요.');
  process.exit(1);
}

const args = process.argv.slice(2);
const ids = args.filter((arg) => !arg.startsWith('--'));
const tagConfig = await readJson(TAGS_FILE);
const tagNames = Object.keys(tagConfig.tags);
const corrections = await readJson(CORRECTIONS_FILE);
const policies = (await readJson(FILE)).map((policy) =>
  policy.classifiedAt ? applyCorrection(policy, corrections[policy.id]) : policy,
);
await save(policies);
// 다시 분류할 때 이전 AI 값이 섞이지 않도록 항상 수집한 원본에서 시작한다.
const sources = new Map((await readJson(SOURCE_FILE)).map((policy) => [policy.id, policy]));

const todo = policies.filter((policy) =>
  ids.length ? ids.includes(policy.id) : args.includes('--all') || !policy.classifiedAt,
);
console.log(`전체 ${policies.length}개 중 ${todo.length}개를 처리합니다.`);

let failed = 0;
let stopped = false;
let nextStart = Date.now();
let saving = Promise.resolve();

// 요청 시작 간격을 지키면서 몇 개씩 동시에 기다린다.
const queue = [...todo];
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
await saving;

async function worker() {
  while (queue.length && !stopped) {
    const { id } = queue.shift();
    const waitMs = Math.max(0, nextStart - Date.now());
    nextStart = Date.now() + waitMs + REQUEST_INTERVAL_MS;
    await sleep(waitMs);
    if (!stopped) await classifyOne(id);
  }
}

async function classifyOne(id) {
  const source = sources.get(id);
  try {
    const ai = await askJson({
      model: MODELS.classify,
      system: SYSTEM,
      prompt: buildPrompt(source, tagConfig),
      schema: buildSchema(source, tagNames),
      apiKey,
      thinkingLevel: CLASSIFY_THINKING,
    });
    const result = applyResult(source, ai, tagNames);
    result.classifiedAt = new Date().toISOString();
    result.classifiedBy = MODELS.classify;
    policies[policies.findIndex((policy) => policy.id === id)] = applyCorrection(result, corrections[id]);
    saving = saving.then(() => save(policies));
    await saving;
    console.log(`${id} ${result.title} → ${result.tags.join(', ') || '없음'}${result.needsReview ? ' [검토]' : ''}`);
  } catch (error) {
    failed++;
    console.error(`${id} 실패: ${error.message}`);
    // 키 오류나 한도 초과는 다음 정책도 똑같이 실패하므로 멈춘다.
    if ([400, 401, 403, 404, 429].includes(error.status)) stopped = true;
  }
}

const left = policies.filter((policy) => !policy.classifiedAt).length;
const review = policies.filter((policy) => policy.needsReview).length;
console.log(`끝. 실패 ${failed}개, 남은 정책 ${left}개, 검토 필요 ${review}개`);
if (failed) process.exitCode = 1;

// 쓰는 도중 멈춰도 파일이 깨지지 않게 임시 파일에 쓴 뒤 바꾼다.
async function save(data) {
  const temp = new URL('../data/policies.json.tmp', import.meta.url);
  await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`);
  await rename(temp, FILE);
}
