// 모델 이름은 이 파일에서만 관리한다. 유료 모델은 사용자 승인 없이 쓰지 않는다.
export const MODELS = {
  extract: 'gemini-3.5-flash-lite', // 챗봇1 조건 추출
  classify: 'gemini-3.5-flash-lite', // 챗봇2 정책 분류 (3.8 Flash는 무료 등급이 혼잡해 응답이 없어 바꿈, 2026-12-29)
};

// 미리 실행하는 작업에서 요청 사이에 쉬는 시간. AI Studio의 분당 한도에 맞춰 조정한다.
export const REQUEST_INTERVAL_MS = 5000;

// 답이 느릴 때를 위해 동시에 기다리는 요청 수. 요청을 시작하는 간격은 위 값을 지킨다.
export const CONCURRENCY = 3;

// 챗봇2의 생각 단계. low보다 high가 태그와 근거를 더 정확하게 골랐다.
export const CLASSIFY_THINKING = 'high';

// 챗봇1은 사용자가 기다리므로 짧게 생각한다.
export const EXTRACT_THINKING = 'low';
