// AI 서버(/api/review)에 묻는다. 이용자가 "AI에게 물어보기"를 눌렀을 때만 부른다.
export const AI_WAIT_SECONDS = 15; // 이 시간이 지나면 규칙이 고른 것을 보여준다

// 답을 돌려준다. 연결 실패, 시간 초과, 서버 오류면 null.
export async function askAi(request) {
  try {
    const response = await fetch('/api/review', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(AI_WAIT_SECONDS * 1000),
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
