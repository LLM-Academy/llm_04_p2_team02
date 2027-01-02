// 문의하거나 찾아갈 곳. 지원 자료의 신청 안내와 공문의 글에 적힌 곳만 보여주고, 온라인이나 전화로만 하는 것에는 붙이지 않는다.
// 모양: { name, address, query }. 주소는 공식 누리집이나 종이에서 확인한 것만 적는다. 주소를 모르면 비우고, 지도에서 이름으로 찾는다.
import { AGENCY, ROAD } from '../letter/find.js';
import { GU_NAMES } from './answers.js';

// 2027-01-01에 그 기관의 누리집에서 확인한 주소. 적지 않은 곳은 누리집을 열지 못해 주소를 확인하지 못했다.
const ADDRESS = {
  '서구청': '광주 서구 경열로 33', // seogu.gwangju.kr 바닥글
  '서구보건소': '광주 서구 경열로 33', // seogu.gwangju.kr/health 바닥글
  '광산구청': '광주 광산구 광산로29번길 15', // gwangsan.go.kr 찾아오시는 길
  '광산구보건소': '광주 광산구 하남마항로48번길 7', // gwangsan.go.kr/health 찾아오시는 길
  '광주시청': '광주 서구 내방로 111', // council.gwangju.go.kr 오시는 길 (시청과 시의회가 같은 주소)
};
const at = (name, { note = '', query = name.startsWith('광주') || name.startsWith('국립') ? name : `광주 ${name}` } = {}) => ({ name, note, address: ADDRESS[name] ?? '', query });
const many = (name, query) => ({ name, note: '여러 곳이 나와요. 가까운 곳을 골라 먼저 전화해 보세요.', address: '', query, many: true });

// 문화 행사의 장소. 자료에는 "ACC 복합 1관 · 무료"처럼 적혀 있다.
const VENUES = [[/^ACC /, '국립아시아문화전당'], [/^광주시립미술관 본관/, '광주시립미술관'], [/^하정웅미술관/, '하정웅미술관'], [/^광주예술의전당/, '광주예술의전당']];

// 신청하거나 물어보러 가는 곳 [글의 한 부분, 사는 구 → 장소]
const OFFICES = [
  [/전세피해지원센터/, () => ({ ...at('광주시청', { note: '1층 전세피해지원센터' }) })],
  [/([동서남북]|광산)구청/, (gu, [name]) => at(name)],
  [/(?<![가-힣])구청/, (gu) => gu && at(`${gu}청`)],
  [/([동서남북]|광산)구 ?보건소/, (gu, [name]) => at(name.replace(' ', ''))],
  [/(?<![동서남북산]구)보건소/, (gu) => gu && at(`${gu}보건소`)],
  [/가족센터/, (gu) => gu && at(`${gu} 가족센터`)],
  [/복지관 방문/, (gu) => gu && many(`${gu}의 노인복지관`, `광주 ${gu} 노인복지관`)],
  [/국민연금공단/, () => many('국민연금공단 지사', '광주 국민연금공단')],
  [/건강보험공단 (지사|방문)/, () => many('국민건강보험공단 지사', '광주 국민건강보험공단')],
  [/광주신용보증재단/, () => at('광주신용보증재단')],
  [/노대동 방문/, () => at('빛고을노인건강타운')],
];
// 신청 안내에는 이름이 없고 지원의 이름이나 받는 것에 있는 곳
const BY_KEY = { s32: ['효령노인복지타운'], s34: ['빛고을국민체육센터', '첨단다목적체육센터', '수완문화체육센터'] };

// 누구의 구인지. 부모님을 위한 지원은 부모님이 사는 구. 광주 밖이거나 모르면 null.
export function guFor(x, a) {
  const gu = x.id.startsWith('c') && a.pick.parentSame !== 'yes' ? a.pick.parentGu : a.gu;
  return GU_NAMES.includes(gu) ? gu : null;
}

// 지원이나 행사 한 건의 { places, center(주민센터에서도 하는지), gu }
export function placesOf(x, a) {
  if (x.field === 'culture') {
    const venue = VENUES.find(([pattern]) => pattern.test(x.get));
    return { places: venue ? [at(venue[1], { note: x.get.split(' · ')[0] })] : [], center: false, gu: null };
  }
  if (!x.open && !x.soon && !x.unclear) return { places: [], center: false, gu: null }; // 접수가 끝난 지원으로 헛걸음하지 않게
  const gu = guFor(x, a), found = [];
  for (const [pattern, make] of OFFICES) {
    const hit = pattern.exec(x.when), place = hit && make(gu, hit);
    if (place && !found.some((p) => p.name === place.name)) found.push(place);
  }
  // 밥을 먹는 지점은 자료에 주소가 없다. 구청이 먹는 곳으로 보이지 않게 적는다.
  if (/지점 방문|점 방문/.test(x.when)) for (const p of found) p.note = '식당이 아니라 물어볼 곳이에요. 지점의 위치를 여기에 물어보세요.';
  for (const name of BY_KEY[x.dataKey] ?? []) found.push(at(name));
  return { places: found, center: /주민센터|행정복지센터/.test(x.when), gu };
}

const ORG = /[가-힣0-9]{1,14}(?:시청|구청|군청|도청|보건소|복지관|센터|세무서|공단|교육청|학교|유치원|어린이집|도서관|법원|경찰서|우체국|재단|병원)/;
const PLACE_LABEL = /장소|제출처|접수처|보내실|보낼 ?곳|오시는|찾아오|방문|위치|소재지/;
const PRACTICE = /연습용|가상 공문|실제 기관이 아닙니다/;

// 공문에 적힌 곳. 찾아갈 곳이라고 적힌 줄의 주소만 쓴다. 받는 사람의 주소일 수 있는 것은 쓰지 않는다.
export function letterPlaces(x) {
  if (x.fake || PRACTICE.test(x.text)) return []; // 가짜일 수 있는 글이나 연습용 공문으로는 찾아가게 하지 않는다.
  const found = [];
  for (const line of x.text.split('\n')) {
    if (/귀하|개인정보|가림|받는/.test(line) || !(PLACE_LABEL.test(line) || AGENCY.test(line))) continue;
    const tight = [...line].map((c, i) => [c, i]).filter(([c]) => !/\s/.test(c)), close = tight.map(([c]) => c).join('');
    const start = close.search(/(?:[가-힣]{2,4}(?:특별시|광역시)|[가-힣]{2,8}통합특별시|광주)?[가-힣]{1,3}[시군구][가-힣0-9]*(?:로|길)[0-9]/), hit = start < 0 ? null : ROAD.exec(close.slice(start));
    if (!hit) continue;
    const from = start + hit.index, address = line.slice(tight[from][1], tight[from + hit[0].length - 1][1] + 1).replace(/[\s,(]+$/, '');
    const rest = line.replace(address, ' '), name = ORG.exec(rest)?.[0] ?? '종이에 적힌 곳';
    if (!found.some((p) => p.address === address)) found.push({ name, note: '', address, query: address });
  }
  if (found.length) return found.slice(0, 3);
  // 주소가 없으면 보낸 기관의 이름으로. "북구청"은 다른 도시에도 있어서, 광주에서 온 것이 분명할 때만 광주의 구청으로 본다.
  const org = ORG.exec(x.from)?.[0];
  if (!org) return [];
  const here = /광주(?!시 (?:오포|초월|곤지암))/.test(x.text) && !/경기도? ?광주/.test(x.text), office = /(?:^|시)((?:[동서남북]|광산)구(?:청|보건소))$/.exec(org)?.[1];
  if (office) return here ? [at(office)] : [];
  return [{ name: org, note: '', address: '', query: here && !org.startsWith('광주') ? `광주 ${org}` : org }];
}

// 지도 앱의 찾기 주소. 누르기 전에는 지도 회사로 아무것도 보내지 않는다.
export const MAPS = [
  ['카카오맵', (q) => `https://map.kakao.com/?q=${encodeURIComponent(q)}`],
  ['네이버지도', (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`],
];
