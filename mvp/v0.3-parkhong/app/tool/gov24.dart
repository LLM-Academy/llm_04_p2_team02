/// 행정안전부 "대한민국 공공서비스(혜택) 정보"의 응답을 앱이 읽는 모양(web/data/benefits.json)으로 바꿉니다.
/// 명세: https://www.data.go.kr/data/15113968/openapi.do (2026-12-30에 확인한 v3)
library;

import 'package:gwangcle/domain/json.dart';

/// 지원조건의 코드 가운데 앱에서 묻는 것과 맞는 것. 값이 "Y"이면 그 사람도 받을 수 있다는 뜻입니다.
const _who = {'JA0301': 'preg', 'JA0302': 'preg', 'JA0303': 'kid', 'JA0320': 'student', 'JA0326': 'work', 'JA0327': 'seek'};

/// 앱에서 묻지 않는 사람들. 이들만 받는 서비스는 넣지 않습니다.
const _special = {
  'JA0313': '농업인', 'JA0314': '어업인', 'JA0315': '축산업인', 'JA0316': '임업인', 'JA0317': '초등학생', 'JA0318': '중학생', 'JA0319': '고등학생', //
  'JA0328': '장애인', 'JA0329': '국가보훈대상자', 'JA0330': '질병·질환자',
};

/// 가구의 조건. 앞의 것만 켜져 있으면 넣지 않고, 뒤의 것은 앱에서 묻지 않으므로 그대로 둡니다.
const _homeSpecial = {'JA0402': '북한이탈주민', 'JA0403': '한부모·조손가정'}, _homeOther = ['JA0404', 'JA0411', 'JA0412', 'JA0413', 'JA0414'];
const _incomes = ['JA0202', 'JA0203', 'JA0204', 'JA0205'];

const _gu = ['북구', '광산구', '서구', '동구', '남구'];

/// 조건에는 표시가 없지만 이름으로 알 수 있는 것. 앱에서 묻지 않거나, 본인이 고를 때만 따로 보여주는 상황입니다.
final _specialName = RegExp('장애|보훈|유공자|군인|장병|군무원|북한이탈|난민|입양|가정위탁|산재|농어촌|영농|농장|폐광|행려자|의로운|소외계층|운임 면제|^외국인|외국 국적|이주여성|이민예정자|청소년복지시설|청소년자문단');

/// 광주에서 받기 어려운 다른 지역의 시설이나 견학.
final _farName = RegExp('서울|인천|부산|대구|울산|강원|제주|경기도|충청|전북|경상|대전(?!환)|견학');

/// 이름은 다르지만 사람이 확인해서 이미 앱에 있는 지원 (2026-12-30에 하나씩 견줌)
const _sameAsApp = {
  '629000000149', // 구직활동수당 (24번)
  '629000000170', 'B55252900220', // 학자금 대출이자 (16번)
  '629000000807', // G-패스 (12번)
  '363000000103', '362000000323', '361000000116', // 광산·북구·남구 장학회 (205~207번)
  'B55252900214', // 고졸 후학습자 장학금 (200번)
};

/// 개인이 받는다고 적혀 있지만, 원문을 보면 회사나 관리사무소가 신청하는 것.
const _company = {'629000000805', '629000000123'}; // 중소사업장 가족친화경영 지원, 영구임대주택 공동 전기요금 지원

/// 신청 기한에는 적혀 있지 않지만, 원문을 보면 새로 신청할 수 없는 것.
const _over = {'SD0000011848'}; // 청년내일채움공제: 2023년까지 가입한 청년만
final _overText = RegExp(r'신규\s?(지원|가입|신청|접수)[이은]?\s?(종료|중단|불가|마감)');

/// 왜 뺐는지 센 수와 함께 돌려줍니다.
typedef Converted = ({List<Json> items, Map<String, int> skipped, Map<String, int> agencies});

/// [services]는 serviceList, [conditions]는 supportConditions의 data. [known]은 사람이 확인해서 이미 앱에 있는 지원의 이름.
Converted convertGov24(List<Json> services, List<Json> conditions, {required DateTime today, Set<String> known = const {}}) {
  final byId = {for (final c in conditions) c['서비스ID']: c}, skipped = <String, int>{}, agencies = <String, int>{}, items = <Json>[];
  final have = {for (final n in known) _plain(n)};
  for (final s in services) {
    final (item, why) = _one(s, byId[s['서비스ID']] ?? const {}, today, have);
    if (item == null) {
      skipped.update(why, (n) => n + 1, ifAbsent: () => 1);
      continue;
    }
    if (item['local'] == 1) agencies.update(item['by'], (n) => n + 1, ifAbsent: () => 1);
    items.add(item);
  }
  return (items: items, skipped: skipped, agencies: agencies);
}

(Json?, String) _one(Json s, Json c, DateTime today, Set<String> known) {
  String text(String key) => '${s[key] ?? ''}'.replaceAll(RegExp(r'\s+'), ' ').trim();
  bool on(String code) => c[code] == 'Y';
  final name = text('서비스명'), by = text('소관기관명'), users = text('사용자구분'), url = text('상세조회URL');
  if (name.isEmpty || !url.startsWith('http')) return (null, '이름이나 주소가 없음');
  final personal = users.isEmpty || users.contains('개인') || users.contains('가구'), shop = users.contains('소상공인');
  if (!personal && !shop || _company.contains('${s['서비스ID']}')) return (null, '기관이나 단체가 받는 것');

  final place = placeOf(by, text('소관기관유형'), '${s['서비스ID']}');
  if (place == null) return (null, '다른 지역');
  if (known.contains(_plain(name)) || _sameAsApp.contains('${s['서비스ID']}')) return (null, '이미 앱에 있는 지원');

  final deadline = lastDate(text('신청기한'));
  if (deadline != null && deadline.isBefore(today) || _closed(text('신청기한'), today) || _over.contains('${s['서비스ID']}') || _overText.hasMatch(text('지원내용'))) return (null, '신청이 끝남');
  if (_specialName.hasMatch(name)) return (null, '앱에서 묻지 않는 사람만 받는 것');
  if (!place.local && _farName.hasMatch(name)) return (null, '다른 지역');

  final from = c['JA0110'] is int ? c['JA0110'] as int : 0, to = c['JA0111'] is int && c['JA0111'] > 0 ? c['JA0111'] as int : 200;
  if (to < 19 || from > 39 || from < 19 && to <= 24) return (null, '청년(만 19~39세)이 받는 것이 아님');

  // 사람의 조건: "해당사항없음"이 켜져 있거나 아무것도 켜져 있지 않으면 누구나
  final who = <String>{if (!on('JA0322')) for (final MapEntry(:key, :value) in _who.entries) if (on(key)) value};
  if (!on('JA0322') && who.isEmpty) {
    final only = [for (final MapEntry(:key, :value) in _special.entries) if (on(key)) value];
    if (only.isNotEmpty) return (null, '앱에서 묻지 않는 사람만 받는 것');
  }
  if (!on('JA0410') && !_homeOther.any(on)) {
    if (on('JA0401')) {
      who.add('multi');
    } else if (_homeSpecial.keys.any(on)) {
      return (null, '앱에서 묻지 않는 사람만 받는 것');
    }
  }
  if (on('JA0201') && !_incomes.any(on)) return (null, '중위소득 50% 이하만 받는 것');
  if (who.isEmpty && RegExp('다문화|결혼이민|국적취득').hasMatch(name)) who.add('multi');
  // 개인도 받는다고 넓게 적혀 있어도 이름이 소상공인이면 소상공인에게만 보여줍니다.
  if (personal && RegExp('소상공인|자영업|소공인').hasMatch(name)) {
    who
      ..clear()
      ..add('self');
  }
  if (shop && !personal) {
    if (users.contains('법인') && !RegExp('소상공인|자영업|소기업|소공인|전통시장|청년|창업').hasMatch(name)) return (null, '기관이나 단체가 받는 것');
    who.add('self');
  }
  // 전국의 누구나 받는 것까지 넣으면 한 사람에게 400건 가까이 나와서, 내 답과 이어지는 것만 넣습니다.
  if (!place.local && who.isEmpty && to > 49) return (null, '전국의 누구나 받는 것');

  final men = on('JA0101'), women = on('JA0102');
  final get = tidy(text('지원내용').isEmpty ? text('서비스목적요약') : text('지원내용')), when = whenText(text('신청기한')), target = targetOf(text('지원내용'));
  return (
    {
      'id': '${s['서비스ID']}',
      'name': _short(_plainMarks(name), 60),
      'by': _short(by, 30),
      'url': url,
      if (target.isNotEmpty) 'for': _short(target, 50),
      if (get.isNotEmpty) 'get': _short(get, 90),
      if (when.isNotEmpty) 'when': _short(when, 40),
      if (deadline != null) 'until': deadline.toIso8601String().substring(0, 10),
      if (place.local) 'local': 1,
      if (place.gu != null) 'gu': place.gu,
      if (from > 0) 'min': from,
      if (to < 120) 'max': to,
      if (men != women) 'sex': women ? 'f' : 'm',
      if (who.isNotEmpty) 'who': [...who],
    },
    '',
  );
}

/// 어디에서 하는 것인지. 광주와 전국이 아니면 null. 경기도 광주시는 다른 지역입니다.
///
/// 통합한 뒤에는 옛 광주와 옛 전남의 기관 이름이 "전남광주통합특별시"로 같습니다. 그래서 서비스 번호[id]의 앞자리(통합하기 전의 기관 번호)로 가릅니다.
/// 629 광주광역시, 646 전라남도, 738 광주시교육청, 849 전남교육청. 629와 646은 2026-12-30에 정부24의 문의 전화(062, 061)와 맞는지 보았습니다.
({bool local, String? gu})? placeOf(String by, String kind, [String id = '']) {
  final name = by.replaceFirst(RegExp(r'^(\(재\)|재단법인)\s*'), '');
  if (const {'광주교통공사', '광주환경공단', '광주신용보증재단'}.contains(name)) return (local: true, gu: null);
  if (RegExp(r'^(광주광역시|전남광주통합특별시)\s*').firstMatch(name) case final city?) {
    final rest = name.substring(city.end);
    for (final g in _gu) {
      if (rest.startsWith(g)) return (local: true, gu: g);
    }
    if (RegExp('^(646|849)').hasMatch(id)) return null;
    // 전남의 시와 군, 옛 전남의 의료원과 재단은 뺍니다. 어느 쪽인지 모르는 기관도 넣지 않습니다.
    return rest.isEmpty || const {'교육청', '도시공사', '경제진흥상생일자리재단'}.contains(rest) ? (local: true, gu: null) : null;
  }
  if (kind.contains('중앙') || kind.contains('공공기관')) return (local: false, gu: null);
  return null;
}

/// 날짜가 아니라 글로 끝났다고 적은 것. "신청마감", 지난해까지의 연도만 적힌 것.
bool _closed(String text, DateTime today) {
  if (RegExp(r'(?<!시\s?)(신청|접수)\s?마감\s?(\)|$)').hasMatch(text)) return true;
  final years = [for (final m in RegExp(r"(?:20|')(2\d)(?=\s*[년.\-/학])").allMatches(text)) 2000 + int.parse(m[1]!)];
  return years.isNotEmpty && years.every((y) => y < today.year);
}

/// 글에 적힌 마지막 날짜. 해마다 되풀이되는 것(1.1~12.31)처럼 연도가 없거나, 시작하는 날만 적혀 있으면(2026.1.5.~예산 소진) null.
DateTime? lastDate(String text) {
  DateTime? last;
  for (final m in RegExp(r'(20\d{2})(?:\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})|(\d{2})(\d{2})(?!\d))').allMatches(text)) {
    final year = int.parse(m[1]!);
    final day = _date(year, m[2] ?? m[4]!, m[3] ?? m[5]!);
    if (day == null) continue;
    // 뒤에 "~"가 오면 시작하는 날. 끝나는 날에 연도가 없으면(~5.29.) 같은 해로 봅니다.
    final open = RegExp(r'^[일.\s]*(?:\([^)]*\))?\s*[~∼～]\s*(?:(\d{1,2})\s*[.\-/월]\s*(\d{1,2})(?!\d))?').firstMatch(text.substring(m.end));
    final end = open == null ? day : (open[1] == null ? null : _date(year, open[1]!, open[2]!));
    if (end != null && (last == null || end.isAfter(last))) last = end;
  }
  return last;
}

DateTime? _date(int year, String month, String day) {
  final m = int.parse(month), d = int.parse(day);
  return m < 1 || m > 12 || d < 1 || d > 31 ? null : DateTime(year, m, d);
}

/// 원문의 글머리 기호와, 앱의 글꼴에 없어서 깨지는 글자를 뺍니다. 뜻은 바꾸지 않습니다.
String _plainMarks(String text) => text
    .replaceAll(RegExp('[ㆍ･∙‧・]'), '·')
    .replaceAll(RegExp('[‐‑–—−]'), '-')
    .replaceAll(RegExp('[∼～]'), '~')
    .replaceAll('旣', '기')
    .replaceAll(RegExp(r'(^|\s)[ㅇㅁo](?=\s|[가-힣(])'), ' ')
    .replaceAll(RegExp(r'''[^가-힣ㄱ-ㅎa-zA-Z0-9\s.,:;~!?%&()\[\]/+\-·'"“”‘’「」…→×=*#@]'''), ' ')
    .replaceAll(RegExp(r'\s+'), ' ')
    .trim();

/// 받는 것을 두 줄로 보여줄 글. "지원내용:"이 있으면 그 뒤부터 적습니다.
String tidy(String text) {
  var t = _plainMarks(text);
  final at = RegExp(r'지원\s?(?:내용|금액)\s*(?:\([^)]*\))?\s*:\s*').firstMatch(t);
  if (at != null && t.length - at.end > 8) t = t.substring(at.end);
  return t.replaceFirst(RegExp(r'^[\s\-:·*.,]+'), '').replaceAll(RegExp(r'\s-\s'), ' · ');
}

/// 원문에 적힌 대상. 받는 것만 줄여 보여주면 "저소득층" 같은 조건이 가려지므로 따로 적습니다.
String targetOf(String text) {
  final m = RegExp(r'대상\s*[:：]\s*(.+?)(?=\s*[○❍●☐□▶]|\s[ㅇ\-*※]\s?|\s\S{2,6}\s*[:：]|$)').firstMatch(text);
  if (m == null) return '';
  final t = _plainMarks(m[1]!);
  return t.endsWith(')') && !t.contains('(') ? t.substring(0, t.length - 1) : t;
}

/// 앱에서 "신청 "을 앞에 붙여 읽는 글. 말이 겹치지 않게 합니다.
String whenText(String text) {
  final t = _plainMarks(text);
  if (!RegExp('[가-힣0-9]').hasMatch(t)) return '';
  if (RegExp(r'^상시\s?신청$').hasMatch(t)) return '언제나';
  if (RegExp(r'^접수\s?기관\s?별\s?상이$').hasMatch(t)) return '기관마다 다름';
  if (RegExp('신청\\s?절차가 없음|신청 ?(불필요|불요)').hasMatch(t)) return '따로 하지 않아도 됨';
  return t.replaceFirst(RegExp(r'^신청\s?(기간|기한)?\s*:?\s*'), '');
}

String _plain(String name) => name.replaceAll(RegExp(r'\(.*?\)|[^가-힣A-Za-z0-9]'), '');
String _short(String text, int max) => text.length <= max ? text : '${text.substring(0, max - 1).trimRight()}…';

/// 붙여 넣은 인증키를 다듬습니다. 앞뒤 빈칸과 따옴표, 잘못 붙은 "Infuser"를 떼고, Encoding 키면 Decoding 키로 바꿉니다. 비어 있으면 null.
String? cleanKey(String? raw) {
  var key = (raw ?? '').replaceAll(RegExp(r'''[\s"']'''), '').replaceFirst(RegExp('^(Infuser|Bearer)', caseSensitive: false), '');
  if (key.isEmpty) return null;
  if (RegExp(r'%[0-9A-Fa-f]{2}').hasMatch(key)) key = Uri.decodeComponent(key);
  return key;
}
