// 모델 이름은 이 파일에서만 관리한다. 팀 챗봇(홍경석 v0.0.1)과 같은 모델과 호출 형식이다.
// 한 모델이 붐비거나 한도를 넘으면 다른 모델이 답할 수 있어 번갈아 묻는다. 둘 다 무료 등급이 있다.
export const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// 정해진 JSON 모양으로만 답하게 해서 Gemini를 한 번 부른다.
export async function askJson({ system, prompt, schema, timeoutMs, signal, turn = 1, apiKey = process.env.GEMINI_API_KEY }) {
  const res = await fetch(`${BASE}/${MODELS[(turn - 1) % MODELS.length]}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: { thinkingLevel: 'low' } },
    }),
    signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), signal].filter(Boolean)),
  });
  if (!res.ok) {
    // 오류 내용에는 보낸 글이 섞일 수 있어 번호와 짧은 이름, 넘긴 한도의 이름만 남긴다.
    const { status, details } = await res.json().then((body) => body?.error ?? {}, () => ({}));
    const quota = (Array.isArray(details) ? details : []).flatMap((d) => d.violations ?? []).map((v) => v.quotaId)[0];
    throw Object.assign(new Error(['Gemini 오류', res.status, status, quota].filter(Boolean).join(' ')), { status: res.status });
  }
  const candidate = (await res.json()).candidates?.[0];
  const text = (candidate?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? '').join('');
  if (!text) throw new Error(`AI 답이 비어 있음 (${candidate?.finishReason ?? '이유 없음'})`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('AI 답이 JSON이 아님');
  }
}
