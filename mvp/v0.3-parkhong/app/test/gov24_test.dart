// 공공데이터 API의 응답을 앱의 목록으로 바꾸는 규칙. 칸 이름과 코드는 공공데이터포털의 명세(v3)와 같습니다. 내용은 시험용입니다.
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/benefits.dart';
import 'package:gwangcle/domain/json.dart';

import '../tool/gov24.dart';

Json service(String id, [Json more = const {}]) => {
      '서비스ID': id, '서비스명': '시험 서비스 $id', '소관기관명': '고용노동부', '소관기관유형': '중앙행정기관', '사용자구분': '개인', '상세조회URL': 'https://www.gov.kr/portal/rcvfvrSvc/dtlEx/$id', //
      '지원내용': '시험용 내용', '신청기한': '상시신청', ...more,
    };

void main() {
  final today = DateTime(2026, 12, 30);
  Converted run(Json s, [Json c = const {}, Set<String> known = const {}]) => convertGov24([s], [{'서비스ID': s['서비스ID'], ...c}], today: today, known: known);
  Json one(Json s, [Json c = const {}]) => run(s, c).items.single;
  Json city(String id, [Json more = const {}]) => service(id, {'소관기관명': '광주광역시', '소관기관유형': '광역시도', ...more}); // 광주의 것은 조건이 없어도 넣음
  String why(Json s, [Json c = const {}, Set<String> known = const {}]) => run(s, c, known).skipped.keys.single;

  test('광주와 전국만 넣고, 구를 알아낸다', () {
    ({bool local, String? gu})? at(String by, [String kind = '지방자치단체']) => placeOf(by, kind);
    expect(at('고용노동부', '중앙행정기관'), (local: false, gu: null));
    expect(at('광주광역시'), (local: true, gu: null));
    expect(at('광주광역시 북구'), (local: true, gu: '북구'));
    expect(at('광주광역시 광산구'), (local: true, gu: '광산구'));
    expect(at('전남광주통합특별시 남구'), (local: true, gu: '남구')); // 통합한 뒤의 이름
    // 통합한 뒤에는 옛 광주와 옛 전남의 이름이 같아서 서비스 번호로 가른다
    expect(placeOf('전남광주통합특별시', '광역시도', '629000000149'), (local: true, gu: null));
    expect(placeOf('전남광주통합특별시', '광역시도', '646000000136'), isNull);
    expect([placeOf('전남광주통합특별시교육청', '교육청', '738000000101')?.local, placeOf('전남광주통합특별시교육청', '교육청', '849000000101')], [true, null]);
    expect(at('전남광주통합특별시광산구시설관리공단'), (local: true, gu: '광산구'));
    expect(at('재단법인전남광주통합특별시경제진흥상생일자리재단'), (local: true, gu: null));
    for (final other in ['전남광주통합특별시순천의료원', '(재)전남광주통합특별시청소년미래재단', '광주도시관리공사', '재단법인광주시문화재단']) {
      expect(at(other), isNull, reason: other);
    }
    for (final other in ['경기도 광주시', '전라남도 나주시', '전남광주통합특별시 순천시', '전남광주통합특별시 해남군', '서울특별시 강남구', '대구광역시 북구']) {
      expect(at(other), isNull, reason: other);
    }
  });

  test('나이, 성별, 하는 일을 옮긴다', () {
    final j = one(service('a'), {'JA0101': 'N', 'JA0102': 'Y', 'JA0110': 19, 'JA0111': 39, 'JA0326': 'Y', 'JA0327': 'Y'});
    expect([j['min'], j['max'], j['sex'], j['who']], [19, 39, 'f', ['work', 'seek']]);
    final all = one(city('b'), {'JA0101': 'Y', 'JA0102': 'Y', 'JA0110': 0, 'JA0111': 120, 'JA0322': 'Y', 'JA0326': 'Y'});
    expect([all['min'], all['max'], all['sex'], all['who']], everyElement(isNull)); // 해당사항없음이면 누구나
    expect(one(service('c', {'사용자구분': '소상공인'}))['who'], ['self']);
    expect(one(city('d', {'사용자구분': '개인||소상공인'}))['who'], isNull);
    expect(one(city('s', {'서비스명': '북구 소상공인 특례보증'}), {'JA0326': 'Y'})['who'], ['self']); // 이름이 소상공인이면 소상공인에게만
    expect(one(service('e'), {'JA0401': 'Y'})['who'], ['multi']); // 다문화 가족은 앱에서 물음
    expect(one(city('f', {'서비스명': '국적취득비용 지원'}))['who'], ['multi']);
  });

  test('전국의 것은 내 답과 이어지는 것만, 청년이 받을 수 있는 것만 넣는다', () {
    expect(why(service('a')), '전국의 누구나 받는 것');
    expect(why(service('b'), {'JA0110': 19, 'JA0111': 64}), '전국의 누구나 받는 것');
    expect(one(service('c'), {'JA0110': 19, 'JA0111': 34})['max'], 34); // 청년만 받는 것
    expect(run(city('d')).items, hasLength(1)); // 광주의 것은 누구나 받아도 넣음
    for (final (from, to) in [(9, 24), (0, 17), (65, 120)]) {
      expect(why(city('e'), {'JA0110': from, 'JA0111': to}), '청년(만 19~39세)이 받는 것이 아님', reason: '$from~$to');
    }
    expect(why(service('f', {'서비스명': '발전소 견학'}), {'JA0320': 'Y'}), '다른 지역');
    expect(run(service('g', {'서비스명': '녹색 대전환 교육'}), {'JA0320': 'Y'}).items, hasLength(1));
  });

  test('앱에서 묻지 않는 사람만 받는 것은 뺀다', () {
    const text = '앱에서 묻지 않는 사람만 받는 것';
    expect(why(service('a'), {'JA0328': 'Y'}), text); // 장애인
    expect(why(service('b'), {'JA0313': 'Y', 'JA0314': 'Y'}), text); // 농업인, 어업인
    expect(why(service('c'), {'JA0402': 'Y'}), text); // 북한이탈주민
    expect(one(service('d'), {'JA0328': 'Y', 'JA0326': 'Y'})['who'], ['work']); // 직장인도 받으면 넣음
    expect(run(city('e'), {'JA0403': 'Y', 'JA0404': 'Y'}).items, hasLength(1)); // 1인 가구도 받으면 넣음
    expect(why(service('f'), {'JA0201': 'Y'}), '중위소득 50% 이하만 받는 것');
    expect(run(city('g'), {'JA0201': 'Y', 'JA0202': 'Y'}).items, hasLength(1));
    expect(why(service('h', {'사용자구분': '법인/시설/단체'})), '기관이나 단체가 받는 것');
    expect(why(service('i', {'사용자구분': '소상공인||법인/시설/단체', '서비스명': '무탄소에너지보증'})), '기관이나 단체가 받는 것');
    expect(why(city('j', {'서비스명': '장애인가정 출산 지원'})), text); // 조건에 없어도 이름으로 앎
  });

  test('끝난 것과 이미 앱에 있는 것은 뺀다', () {
    expect(why(service('a', {'신청기한': '2026.03.30.~2026.05.29.'})), '신청이 끝남');
    for (final over in ['2026.3.30.(월) ~ 5.29.(금)', '20250901~20250930', '2024년 공고 시 별도 안내', "'25.2.24.~3.7.", '상시 신청(2026년 접수 마감)', '신청마감']) {
      expect(why(city('a', {'신청기한': over})), '신청이 끝남', reason: over);
    }
    for (final open in ['예산 소진 시 접수마감', '2026. 2. ~ (예산소진시 마감)', '2025.3.1. ~ 2027년 예산 소진', '2026.1.5.(월)~예산 소진 시', '-']) {
      expect(run(city('a', {'신청기한': open})).items, hasLength(1), reason: open);
    }
    expect(why(city('a', {'지원내용': "'24년부터 신규지원이 종료되어"})), '신청이 끝남');
    expect(one(city('b', {'신청기한': '2026-01-02 ~ 2026-12-31'}))['until'], '2026-12-31');
    expect(one(city('c', {'신청기한': '매년 1.1~12.31'}))['until'], isNull);
    expect(why(service('d', {'서비스명': '국민내일배움카드 (직업훈련)'}), const {}, {'국민내일배움카드'}), '이미 앱에 있는 지원');
    expect(why(service('e', {'상세조회URL': null})), '이름이나 주소가 없음');
  });

  test('원문의 기호를 걷어 내고, 겹치는 말을 줄인다', () {
    expect(tidy('❍ 지원대상 : 1인자영업자 (고용∙산재보험 旣 가입자) ❍ 지원내용 : 고용보험료 20~30% 지원'), '고용보험료 20~30% 지원');
    expect(targetOf('○ 사업 - 사업대상 : 저소득층 출산산모(기초생활수급권자, 차상위) - 지원금액 : 10만원'), '저소득층 출산산모(기초생활수급권자, 차상위)');
    expect([targetOf('○ 지원대상 : 북구 소상공인 ○ 지원내용 : 대출'), targetOf('이자 지원')], ['북구 소상공인', '']);
    expect(tidy('ㅇ가족기념일 조기퇴근제 - 본인 연가 외에 2시간'), '가족기념일 조기퇴근제 · 본인 연가 외에 2시간');
    expect(tidy('☐ 점포당 최대 200만원※한 번만'), '점포당 최대 200만원 한 번만');
    expect([whenText('상시신청'), whenText('접수기관 별 상이'), whenText('-'), whenText('신청 불필요'), whenText('2026.3.3.～ 자금 소진 시')], ['언제나', '기관마다 다름', '', '따로 하지 않아도 됨', '2026.3.3.~ 자금 소진 시']);
  });

  test('바꾼 것은 앱이 모두 읽을 수 있다', () {
    final long = '가나다라 ' * 100;
    final (:items, skipped: _, :agencies) = convertGov24([
      for (var i = 0; i < 5; i++) city('n$i', {'지원내용': long, '신청기한': long, '서비스명': '$i $long'}),
      service('g', {'소관기관명': '광주광역시 북구', '지원내용': null, '서비스목적요약': '요약'}),
    ], [{'서비스ID': 'n0', 'JA0110': 19, 'JA0111': 34, 'JA0320': 'Y'}], today: today);
    expect(readBenefits({'format': 1, 'items': items}), hasLength(6));
    expect(items.map((i) => (i['get'] as String).length), everyElement(lessThanOrEqualTo(90)));
    expect([items.last['get'], items.last['gu'], agencies], ['요약', '북구', {'광주광역시': 5, '광주광역시 북구': 1}]);
  });

  test('붙여 넣은 인증키를 다듬는다', () {
    const key = 'ab+c/d12==';
    for (final raw in [key, ' $key\n', '"$key"', 'Infuser $key', 'ab%2Bc%2Fd12%3D%3D', 'Infuser ab%2Bc%2Fd12%3D%3D']) {
      expect(cleanKey(raw), key, reason: raw);
    }
    expect([cleanKey(null), cleanKey(' ')], [null, null]);
    expect(Uri.https('a.kr', '/', {'serviceKey': cleanKey(key)}).query, 'serviceKey=ab%2Bc%2Fd12%3D%3D'); // 주소에 붙일 때는 다시 Encoding 모양
  });
}
