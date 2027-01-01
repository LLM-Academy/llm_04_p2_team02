/// 공공데이터에서 자동으로 찾은 혜택. 사람이 원문을 확인한 지원(catalog)과 섞지 않고 따로 보여줍니다.
///
/// 목록은 web/data/benefits.json에서 받습니다. 만드는 도구(tool/fetch_benefits.dart)와 함께 쓰므로 Flutter를 불러오지 않습니다.
/// 파일의 모양은 docs/공공데이터_연결.md에 있습니다.
library;

import 'json.dart';

class Benefit {
  Benefit(Json j)
      : id = '${j['id']}',
        name = j['name'],
        by = j['by'] ?? '',
        gu = j['gu'],
        local = j['local'] == 1 || j['gu'] != null,
        target = j['for'] ?? '',
        get = j['get'] ?? '',
        when = j['when'] ?? '',
        url = j['url'],
        until = j['until'] == null ? null : DateTime.parse(j['until']),
        minAge = j['min'],
        maxAge = j['max'],
        sex = j['sex'],
        who = {...strings(j['who'])},
        special = j['special'] ?? '';

  /// [target]은 원문에 적힌 대상, [get]은 받는 것.
  final String id, name, by, target, get, when, url;

  /// 신청이 끝나는 날. 지나면 목록에서 뺍니다.
  final DateTime? until;

  /// 구에서 하는 것이면 그 구. 광주에서 하는 것이면 [local].
  final String? gu;
  final bool local;
  final int? minAge, maxAge;

  /// f 여성만, m 남성만.
  final String? sex;

  /// 이 가운데 하나에 해당해야 하는 것: work, self, seek, student, kid, preg, parent, multi. 비어 있으면 누구나.
  final Set<String> who;

  /// 앱에서 묻지 않는 사람들만 받는 것이면 그 이름. 예: 장애인, 군인, 농업인. 목록에서 뺍니다.
  final String special;
}

const benefitsFormat = 1;

/// 받은 목록을 써도 되는지. 한 건이 잘못되었으면 그 건만 빼고, 모양이 다르면 통째로 쓰지 않습니다.
List<Benefit>? readBenefits(Object? data) {
  if (data is! Json || data['format'] != benefitsFormat || data['items'] is! List) return null;
  final ids = <String>{};
  bool age(Object? n) => n == null || n is int && n >= 0;
  bool text(Object? t) => t == null || t is String;
  bool good(Object? j) {
    if (j is! Json || j['id'] == null || j['name'] is! String || (j['name'] as String).trim().isEmpty || j['url'] is! String) return false;
    final url = Uri.tryParse(j['url']);
    return url != null &&
        const {'https', 'http'}.contains(url.scheme) &&
        url.host.contains('.') &&
        age(j['min']) &&
        age(j['max']) &&
        (j['until'] == null || j['until'] is String && DateTime.tryParse(j['until']) != null) &&
        [for (final k in const ['by', 'gu', 'for', 'get', 'when', 'sex', 'special']) j[k]].every(text) &&
        (j['who'] == null || j['who'] is List && (j['who'] as List).every((w) => w is String)) &&
        ids.add('${j['id']}');
  }

  return [for (final j in data['items'] as List) if (good(j)) Benefit(j as Json)];
}
