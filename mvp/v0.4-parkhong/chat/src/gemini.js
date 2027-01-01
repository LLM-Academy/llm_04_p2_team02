const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 정해진 JSON 형식으로만 답하게 해서 Gemini를 부른다. 429, 서버 오류, 시간 초과는 기다렸다가 다시 시도한다.
export async function askJson({ model, system, prompt, schema, apiKey, thinkingLevel = 'low', maxTries = 5, timeoutMs = 60_000, retryOnLimit = true }) {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: { thinkingLevel } },
  });

  for (let attempt = 1; ; attempt++) {
    const { status, data, detail, daily, retryAfter } = await send(`${BASE}/${model}:generateContent`, body, apiKey, timeoutMs);

    if (data) {
      const candidate = data.candidates?.[0];
      const text = (candidate?.content?.parts ?? [])
        .filter((part) => !part.thought)
        .map((part) => part.text ?? '')
        .join('');
      if (!text) throw new Error(`AI 답이 비어 있음 (${candidate?.finishReason ?? '이유 없음'})`);
      return JSON.parse(text);
    }

    const canRetry = status === 'timeout' || (status === 429 && retryOnLimit) || status >= 500;
    if (!canRetry || attempt === maxTries) {
      const error = new Error(`Gemini 오류 ${status}: ${detail}`);
      error.status = status;
      error.daily = daily;
      throw error;
    }
    const waitMs = (retryAfter || 5 * 2 ** (attempt - 1)) * 1000;
    console.log(`  ${status} 응답, ${waitMs / 1000}초 뒤 다시 시도 (${attempt}/${maxTries - 1})`);
    await sleep(waitMs);
  }
}

async function send(url, body, apiKey, timeoutMs) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) return { status: res.status, data: await res.json() };
    const text = await res.text();
    return {
      status: res.status,
      detail: text.slice(0, 300),
      // 하루 한도인지 분당 한도인지는 오류 내용의 한도 이름으로 구분한다.
      daily: res.status === 429 && /PerDay/i.test(text),
      retryAfter: Number(res.headers.get('retry-after')),
    };
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error;
    return { status: 'timeout', detail: `${timeoutMs / 1000}초 안에 답이 없음` };
  }
}
