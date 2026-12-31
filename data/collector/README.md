# 광클 새 지원 수집기 (시연용)

보조금24 자료에서 팀 표(`data/list.csv`)에 없는 광주 지원을 찾아, 사람이 승인한 것만 표 끝에 더합니다.
파이썬 3만 있으면 되고 AI 없이도 돌아갑니다. 작성 2026-12-31, 상태: 시연용(팀 확인 전).

## 쓰는 법 (`data/collector` 폴더에서)

```bash
python3 collect.py --list ../list.csv --source ../../mvp/v0.2/app/web/data/benefits.json --check 5
```

1. `output/candidates.csv`를 엽니다.
2. 링크의 공고를 확인하고, 내용을 고친 뒤 `승인` 칸에 `O`를 적습니다.
3. 승인한 것만 더합니다.

```bash
python3 approve.py --list ../list.csv
```

4. 앱 반영: `gwangcle` 앱 폴더에서 `import_extra.dart` → `update_data.dart` → 배포 (앱 문서 `docs/매주_업데이트.md`).

## 앱에 붙일 때 알아둘 것
- 앱의 "더 고르기"에는 `분야`가 `창업`이거나, `분야`가 `혜택`이고 `세부 분야`가 앱의 묶음인 줄만 나옵니다.
  후보는 `세부 분야: 없음`으로 들어가므로 승인할 때 골라 적어야 화면에 보입니다.
- 후보의 값은 보조금24 자료를 그대로 옮긴 것이고 공고와 대조하기 전입니다.
- 이름 비교로 겹침을 거르므로, 이름이 다르게 적힌 같은 지원은 남을 수 있습니다.

## 아직 안 되는 것
- 온통청년 API (키 발급 전), 매주 자동 실행, 메일 알림, 금액·날짜 자동 대조
- `import_extra.dart`로 실제 변환해 보는 시험

## 공공데이터 API로 한 번에 받기 (`auto.py`)

```bash
python3 auto.py
```

새 광주 지원을 `output/candidates.csv` 끝에 더하고 중복 표시를 합니다. 승인 칸은 비워 두고, `list.csv`는 읽기만 합니다.

- 필요한 것: "대한민국 공공서비스(혜택) 정보" 인증키 (https://www.data.go.kr/data/15113968/openapi.do). 클라우드 환경의 Network secrets(`api.odcloud.kr`, `Authorization`, Prefix `Infuser`) 또는 환경 변수 `DATA_GO_KR_KEY`.
- 한계: 보조금24 자료 값이며 공고 원문 대조가 아닙니다. 이름이 다르면 중복을 놓칩니다(12/31 시험: 손으로 찾은 12건 중 6건).
- 실제 키로는 아직 시험하지 않았습니다(가짜 응답으로만 시험).

### 매주 자동 실행 (GitHub Actions)

`.github/workflows/collect.yml`이 금요일 오전 9시 47분(한국 시간)쯤 돌립니다. GitHub 사정으로 늦어질 수 있습니다.
키는 저장소 Settings → Secrets and variables → Actions → `DATA_GO_KR_KEY`에 넣습니다. 바로 돌려 보려면 Actions 탭에서 `Run workflow`를 누릅니다.

`공고 확인` 칸 앞의 `[상황: …]`은 지원 이름만 보고 붙인 표시입니다. 승인할 때 참고만 하고, `세부 분야`는 직접 골라 적습니다.
