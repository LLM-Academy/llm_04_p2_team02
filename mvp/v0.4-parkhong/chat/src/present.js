import { agesOf } from './search.js';

// 저장된 값을 화면에 보여줄 글자로 바꾼다. 내용을 새로 만들지 않는다.
export function ageText({ ageStatus, ageMin, ageMax }) {
  if (ageStatus === 'none') return '제한 없음';
  if (ageStatus === 'unknown') return '확인 필요';
  if (!ageMin) return `만 ${ageMax}세 이하`;
  return ageMax === null ? `만 ${ageMin}세 이상` : `만 ${ageMin}~${ageMax}세`;
}

// 사용자가 말한 나이. 태어난 연도로 말했으면 계산한 나이도 함께 보여준다.
export function knownAgeText(state, today) {
  const ages = agesOf(state, today);
  if (!ages) return null;
  if (state.birthYear === null) return `${state.age}세`;
  return `${state.birthYear}년생 (만 ${[...new Set(ages)].join('~')}세)`;
}

export function incomeText({ incomeStatus, incomeCondition }) {
  return { none: '제한 없음', unknown: '확인 필요' }[incomeStatus] ?? incomeCondition;
}

// applyText는 앱의 신청 안내와 같은 문장. "상시인데 사업은 12월 31일까지"처럼 날짜만으로는 다 말할 수 없을 때 있다.
export function periodText({ applyStatus, applyStart, applyEnd, applyText }) {
  return applyText ?? { none: '상시', unknown: '확인 필요' }[applyStatus] ?? `${applyStart ?? ''} ~ ${applyEnd ?? ''}`;
}

const field = (label, value) => ({ label, value, check: value === '확인 필요' });

// 앱에도 있는 지원. 글은 모두 앱의 자료와 규칙에서 온 것이다.
function appItem({ policy: p, onlyFor }) {
  return {
    id: p.id,
    title: p.title,
    onlyFor,
    status: p.status ?? null,
    fields: [
      p.by && field('하는 곳', p.by),
      p.target && field('대상', p.target),
      p.ageStatus && field('나이', ageText(p)),
      p.incomeStatus && field('소득', incomeText(p)),
      field('신청 기간', p.applyText),
    ].filter(Boolean),
    benefit: p.benefit,
    asks: p.asks,
    notes: [p.loan, p.checked].filter(Boolean),
    links: [{ label: p.linkTitle, url: p.url }],
  };
}

// 화면에 필요한 값만 보낸다. "확인 필요"인 칸은 check로 표시한다.
export function toItem({ policy, onlyFor }) {
  if (policy.app) return appItem({ policy, onlyFor });
  return {
    id: policy.id,
    title: policy.title,
    onlyFor,
    fields: [
      field('지역', policy.region.join(', ')),
      field('나이', ageText(policy)),
      field('소득', incomeText(policy)),
      field('신청 기간', periodText(policy)),
    ],
    benefit: policy.benefit,
    notes: ['챗봇에만 있는 지원이에요. 앱 목록에는 나오지 않아요.'],
    links: [
      { label: policy.urlType === '신청 사이트' ? '신청 사이트 열기' : '안내 페이지 열기', url: policy.url },
      { label: '온통청년에서 원문 보기', url: policy.source.url },
    ].filter((link, i, all) => all.findIndex(({ url }) => url === link.url) === i),
  };
}
