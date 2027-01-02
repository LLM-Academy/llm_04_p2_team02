# AI 점검 서버

광클 앱의 "AI에게 물어보기"를 처리하는 작은 서버입니다. AI 키를 앱 대신 여기에 보관합니다.
Node 22 이상만 있으면 되고, 따로 설치할 라이브러리는 없습니다.

```
앱 ── 나이대, 구, 지원 목록 ──▶ 이 서버 ──▶ Gemini
앱 ◀── 먼저 볼 지원 1~3건과 이유 ── (답 검사) ◀──
```

## 1. AI 키 받기

[Google AI Studio](https://aistudio.google.com)에서 API 키를 만듭니다. 결제 수단을 연결하지 않은 키를 쓰면 요금이 나오지 않습니다.
**키는 채팅, 깃, 앱 코드에 넣지 마세요.** 아래의 `.env` 파일과 버셀 설정에만 넣습니다.

## 2. 내 컴퓨터에서 시험하기

이 폴더(`gwangcle/server`)에서 실행합니다.

```bash
cp .env.example .env
```

`.env`를 메모장으로 열어 `GEMINI_API_KEY=` 뒤에 키를 붙여 넣고 저장한 뒤, 예시 인물 세 명으로 실제 AI를 불러 봅니다.

```bash
npm run try
```

사람마다 고른 지원과 이유, 걸린 시간이 나옵니다. 이제 서버를 켭니다.

```bash
npm start
```

터미널을 하나 더 열어 `gwangcle` 폴더에서 앱을 실행합니다. 이 주소는 크롬에서만 됩니다. 폰은 3번처럼 배포한 주소를 씁니다.

```bash
flutter run -d chrome --dart-define=TODAY=2026-12-30 --dart-define=REVIEW_URL=http://localhost:3000/api/review
```

## 3. 앱과 함께 배포하기 (지금 쓰는 방법)

앱을 올리는 버셀 프로젝트(`gwangju-app-3`)에 서버까지 한 묶음으로 올립니다. 새 프로젝트도 명령어 로그인도 필요 없습니다.

1. **처음 한 번:** 버셀에서 `gwangju-app-3` → Settings → Environment Variables에 `GEMINI_API_KEY`를 넣습니다. 넣은 뒤에 올린 배포부터 적용됩니다.
2. `gwangcle` 폴더에서 앱을 만들고 서버를 넣습니다.

```bash
flutter build web --no-web-resources-cdn --dart-define=REVIEW_URL=/api/review
```

```bash
node server/bundle.js build/web
```

3. `build/web` 폴더를 버셀의 `gwangju-app-3` 프로젝트 화면에 끌어다 놓습니다.

키가 없거나 서버가 답하지 않으면 앱은 앱이 고른 순서를 보여줍니다.

## 4. AI 답을 사람이 확인하기

예시 인물 세 명에게 다섯 번씩 물어 표를 만듭니다. 이유가 맞는 말인지는 사람이 표에 적습니다.

```bash
node server/record.js https://gwangju-app-3.vercel.app/api/review 5 > docs/qa/ai-기록.md
```

[1차 기록](../docs/qa/ai-기록_1차.md)에서 틀린 이유 6건을 찾아 고쳤고, [2차 기록](../docs/qa/ai-기록_2차.md)에 고친 뒤의 답이 있습니다.

## 서버만 따로 배포하기

이 폴더에서 차례로 실행합니다. 두 번째에서 새 프로젝트를 만들고, 세 번째에서 물어보면 키를 붙여 넣습니다.

```bash
npx vercel login
```

```bash
npx vercel link
```

```bash
npx vercel env add GEMINI_API_KEY production
```

```bash
npx vercel --prod
```

나온 주소 뒤에 `/api/review`를 붙여 앱에 넘깁니다.

```bash
flutter run --dart-define=REVIEW_URL=https://프로젝트이름.vercel.app/api/review
```

앱을 웹으로도 배포하면 그 주소를 `ALLOWED_ORIGINS`에 넣고 다시 배포해야 합니다. (`npx vercel env add ALLOWED_ORIGINS production`)

## 하는 일

- 웹 화면은 이용자가 직접 고른 상황도 정해진 표시로 보냅니다(직장, 가게, 구직 중, 학생, 쉬는 중, 이사, 아이를 키움, 부모님을 모심). 서버는 이 표시만 받고, AI는 같은 분야에서 고르는 차례와 이유에만 씁니다. 한부모, 장애, 건강, 임신, 전세사기, 다문화는 받지 않습니다. Flutter 앱은 상황을 보내지 않고, 그때는 전과 같은 지시를 씁니다.
- 상황을 보냈을 때는 고르지 않은 상황을 짐작한 이유, "구직 중이라서 지원돼요"처럼 상황을 까닭으로 확정하는 이유, 어색한 문장도 거릅니다.
- 모양이 맞는 요청만 받습니다. 앱이 보내기로 한 것 말고는 AI에 넘기지 않습니다.
- AI는 받은 목록 안에서만 고를 수 있고, 한 건은 이용자에게 가장 중요한 분야에서 고릅니다. 신청 방법은 AI에 넘기지 않습니다.
- 확정하는 말, 자료에 없는 숫자, 한글로 쓴 금액, 링크, 가족을 짐작한 말, 끝나는 날이나 조건을 자료와 다르게 말한 것은 버리고, 모자란 만큼 다시 묻습니다. 하나도 남지 않으면 실패로 답하고, 앱은 앱이 고른 순서를 보여줍니다.
- 3.5초 안에 답이 없거나 실패하면 다시 물어, 세 번까지 묻고 먼저 온 맞는 답을 씁니다. 두 번째는 다른 모델에 묻습니다. 모두 13초 안에 끝냅니다. 앱은 15초를 기다립니다.
- 답에 걸린 시간(`server-timing`)과 실패한 까닭(`cause`)을 붙입니다. 받은 내용과 키는 넣지 않습니다.
- 한 주소에서 1분에 10번까지 받습니다.
- 받은 내용은 저장하지도 기록하지도 않습니다. 오류가 나면 이유만 남깁니다.

지시문과 답 검사는 `src/review.js`, 모델 이름은 `src/gemini.js`에 있습니다.

## 테스트

```bash
npm test
```

`examples/`는 앱이 실제로 보내는 요청입니다. 앱의 자료나 보내는 내용을 바꾸면 `gwangcle` 폴더에서 다시 만듭니다.

```bash
flutter test --dart-define=UPDATE=true test/review_test.dart
```

## 막힐 때

| 증상 | 할 일 |
|---|---|
| `running scripts is disabled` | PowerShell 대신 명령 프롬프트(cmd)에서 실행 |
| `Gemini 오류 400` 또는 `403` | 키를 잘못 붙여 넣었는지 확인 |
| `Gemini 오류 404` | 모델 이름이 바뀌었는지 확인하고 `src/gemini.js` 수정 |
| `Gemini 오류 429` | 무료 사용 한도를 넘음. 잠시 뒤에 다시 시도 |
| 앱에 "AI가 답하지 못해서"가 나옴 | 서버를 켠 터미널이나 버셀의 Logs에서 "점검 실패" 이유 확인 |
| 앱에 AI 질문이 나오지 않음 | `REVIEW_URL`을 넣고 앱을 다시 실행 |

## 공개하기 전에 확인할 것

- [x] 무료 키로 보낸 내용은 구글이 서비스 개선에 쓸 수 있습니다([약관](https://ai.google.dev/gemini-api/terms), 2026년 12월 30일에 검색으로 확인). 그래서 보내기 전에 화면에서 알리고, 이용자가 고를 때만 보냅니다.
- [ ] 4번의 표를 팀이 읽고 적기
