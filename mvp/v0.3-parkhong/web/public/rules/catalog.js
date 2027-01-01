// 지원 자료를 규칙이 쓰는 모양으로 묶는다. (app/lib/domain/catalog.dart를 옮김)
// 원본은 app/assets/data의 youth, senior, extra, guide, meta 파일이다.
import { parseDay } from './util.js';

export function makeCatalog({ youth, senior, extra = [], guide, meta }) {
  return {
    youth, // 청년·정착 지원
    senior, // 노인복지 지원
    extra, // "더 고르기"의 혜택
    todos: guide.todos, // 이사 단계마다 할 일
    events: guide.events, // 문화 행사
    closedLife: guide.closed ?? {}, // 접수가 끝난 가족·육아와 소상공인 지원: 번호 → 언제 왜 끝났는지
    median: guide.median ?? {}, // 연도 → 기준 중위소득(1인 가구부터, 한 달에 몇 원)
    version: meta?.version ?? '',
    checkedAt: meta?.checkedAt ? parseDay(meta.checkedAt) : null,
    // 최근에 올린 기록: 올린 날, 자료의 버전, 새로 넣은 지원의 이름(a13, s7), 고친 지원의 이름 → 바뀐 칸
    news: (meta?.news ?? []).map(({ date, version = null, added = [], changed = {} }) => ({ date: parseDay(date), version, added, changed })),
  };
}
