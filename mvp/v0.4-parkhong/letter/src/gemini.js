// 공문 사진을 읽고 번역할 때 쓰는 Gemini 호출. 사진(images)은 JPEG의 base64 글.
// 구글의 OpenAI 호환 주소를 쓴다. 앱의 다른 AI(app/server, chat)와 주소만 다르고 같은 키를 쓴다.
const URL_ = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';

// 모델 이름은 여기에서만 관리한다. 한 모델이 붐비면 다른 모델에 묻는다. 둘 다 무료 등급이 있다.
export const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export async function askJson({ system, prompt, images = [], schema, timeoutMs, turn = 0, apiKey, model = MODELS[turn % MODELS.length] }) {
  const content = [...images.map((data) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${data}` } })), { type: 'text', text: prompt }];
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model, reasoning_effort: 'low',
      messages: [{ role: 'system', content: system }, { role: 'user', content }],
      response_format: { type: 'json_schema', json_schema: { name: 'answer', schema } },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // 오류 내용에는 보낸 글이 섞일 수 있어 번호와 짧은 이름만 남긴다.
    const body = await res.json().catch(() => null), { status } = (Array.isArray(body) ? body[0] : body)?.error ?? {};
    throw Object.assign(new Error(['Gemini 오류', res.status, status].filter(Boolean).join(' ')), { status: res.status });
  }
  const text = (await res.json()).choices?.[0]?.message?.content;
  if (!text) throw new Error('AI 답이 비어 있음');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('AI 답이 JSON이 아님');
  }
}
