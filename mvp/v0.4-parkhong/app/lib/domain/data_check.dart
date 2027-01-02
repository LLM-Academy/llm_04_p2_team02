/// 지원 자료의 검사와 비교. 앱과 tool/update_data.dart가 함께 쓰므로 Flutter를 불러오지 않습니다.
library;

import 'json.dart';
import 'more.dart';

const _gu = {'북구', '광산구', '서구', '동구', '남구'};
const _fields = {'', 'home', 'money', 'job', 'family', 'shop', 'senior', 'move'};
const _jobs = {'work', 'seek', 'student', 'self'};
const _states = {'open', 'always', 'closed', 'ask'};
const _groups = {'돌봄', '건강', '생활비', '교통', '일·여가', '보훈'};

const _youthKeys = {
  'id', 'stage', 'field', 'short', 'icon', 'name', 'by', 'age', 'live', 'income', 'noHouse', 'ask', 'askJob', 'get', 'when', 'state', 'url', 'quote', 'loan', //
  'rentAsk', 'gu', 'beforeAsk', 'end', 'age39', 'age19', 'age18', 'job', 'jobAsk', 'level', 'med', 'rentNo', 'opens', 'added', 'never', 'guAsk', 'conflict', //
  'military', 'sme', 'tag', 'fund', 'askCompany', 'askOver', 'more', 'medSoft', 'weekday', 'hours', 'ageAsk',
};
const _seniorKeys = {'id', 'group', 'name', 'short', 'icon', 'get', 'when', 'quote', 'url', 'rule', 'loan', 'pay', 'facilityGu', 'tag', 'source', 'opens', 'added'};
const _ruleKeys = {'min', 'minBy', 'ageSoft', 'bornBy', 'gu', 'near', 'move', 'wait', 'need', 'soft', 'any', 'bar', 'home', 'vet', 'have', 'ask', 'closed', 'months'};

/// 자료의 잘못된 곳을 사람이 읽을 수 있는 말로 돌려줍니다. 비어 있으면 괜찮은 것입니다.
/// [icons]를 넘기면 앱에 있는 아이콘인지도 봅니다. [strict]이면 모르는 칸 이름도 잘못으로 봅니다. (오타 찾기)
List<String> checkData({required Object? youth, required Object? senior, Set<String>? icons, bool strict = false}) {
  final problems = <String>[];
  void list(String kind, Object? data, Set<String> keys, void Function(Json s, void Function(String) bad) more) {
    if (data is! List || data.isEmpty) return problems.add('$kind 자료가 비어 있거나 목록이 아닙니다.');
    final ids = <int>{};
    for (final (i, s) in data.indexed) {
      if (s is! Json) {
        problems.add('$kind ${i + 1}번째: 모양이 다릅니다.');
        continue;
      }
      void bad(String what) => problems.add('$kind ${s['id'] ?? '${i + 1}번째'} ${s['name'] ?? ''}: $what');
      final id = s['id'];
      if (id is! int || id < 1) {
        bad('id는 1보다 큰 숫자여야 합니다.');
      } else if (!ids.add(id)) {
        bad('id가 겹칩니다.');
      }
      for (final (k, max) in const [('name', 60), ('short', 24), ('get', 200), ('when', 200), ('icon', 20)]) {
        final v = s[k];
        if (v is! String || v.trim().isEmpty) {
          bad('$k 칸이 비어 있습니다.');
        } else if (v.length > max) {
          bad('$k 칸이 너무 깁니다. ($max자까지)');
        }
      }
      if (icons != null && s['icon'] is String && !icons.contains(s['icon'])) bad('앱에 없는 아이콘입니다: ${s['icon']}');
      final url = s['url'] is String ? Uri.tryParse(s['url']) : null;
      if (url == null || !const {'https', 'http'}.contains(url.scheme) || !url.host.contains('.')) bad('url이 주소가 아닙니다.');
      if (s['quote'] != null && s['quote'] is! String) bad('quote는 글이어야 합니다.');
      if (s['loan'] != null && !const {1, 2}.contains(s['loan'])) bad('loan은 1(대출)이나 2(집을 담보로)입니다.');
      if (s['added'] != null && !_isDate(s['added'])) bad('added는 2027-01-05 같은 날짜여야 합니다.');
      if (s['opens'] case final Object opens) {
        if (opens is! List || opens.isEmpty || !opens.every(_isDate)) {
          bad('opens는 ["2026-01-08"] 같은 날짜 목록이어야 합니다.');
        } else if (s['when'] is String && !opens.every((d) => _mentions(s['when'], d))) {
          bad('opens의 날짜가 when 글에 없습니다. 공고에 적힌 날짜만 넣으세요.');
        }
      }
      if (strict) {
        for (final k in s.keys) {
          if (!keys.contains(k)) bad('모르는 칸 이름입니다: $k');
        }
      }
      more(s, bad);
    }
  }

  list('청년', youth, _youthKeys, (s, bad) {
    if (!_fields.contains(s['field'])) bad('모르는 분야입니다: ${s['field']}');
    if (!_states.contains(s['state'])) bad('state는 open, always, closed, ask 가운데 하나입니다.');
    if (s['end'] != null && !_isDate(s['end'])) bad('end는 날짜여야 합니다.');
    if (s['ageAsk'] case final Object a) {
      if (a is! List || a.length != 2 || a[0] is! int || a[1] is! String || s['age'] is! List || a[0] as int <= ((s['age'] as List)[1] as int)) bad('ageAsk는 [39, "질문"]처럼, 늘려 주는 나이와 질문을 적습니다.');
    }
    if (s['weekday'] case final Object w) {
      if (w is! int || w < 1 || w > 7) bad('weekday는 1(월요일)부터 7(일요일)까지의 숫자입니다.');
      if (s['end'] == null) bad('weekday를 적으면 사업이 끝나는 날(end)도 적어야 합니다.');
    }
    if (s['hours'] case final Object h) {
      if (h is! String || !h.endsWith('시')) bad('hours는 14~17시처럼 적습니다.');
      if (s['weekday'] == null) bad('hours는 weekday와 함께 적습니다.');
    }
    if (s['gu'] != null && !_gu.contains(s['gu'])) bad('모르는 구입니다: ${s['gu']}');
    if (s['age'] case final Object age) {
      if (age is! List || age.length != 2 || age.any((n) => n is! int) || (age[0] as int) > (age[1] as int)) bad('age는 [19, 39] 같은 두 숫자여야 합니다.');
    }
    for (final k in const ['job', 'jobAsk']) {
      if (s[k] != null && (s[k] is! List || !(s[k] as List).every(_jobs.contains))) bad('$k에 모르는 값이 있습니다.');
    }
    if (s['ask'] != null && !_isTexts(s['ask'])) bad('ask는 질문 목록이어야 합니다.');
    checkMore(s).forEach(bad);
    for (final k in const ['income', 'med', 'conflict']) {
      if (s[k] != null && s[k] is! int) bad('$k는 숫자여야 합니다.');
    }
  });
  list('노인복지', senior, _seniorKeys, (s, bad) {
    if (!_groups.contains(s['group'])) bad('모르는 묶음입니다: ${s['group']}');
    if (s['quote'] is! String) bad('quote 칸이 비어 있습니다.');
    if (s['facilityGu'] != null && !_gu.contains(s['facilityGu'])) bad('모르는 구입니다: ${s['facilityGu']}');
    final rule = s['rule'];
    if (rule is! Json) return bad('rule 칸이 없습니다.');
    if (strict) {
      for (final k in rule.keys) {
        if (!_ruleKeys.contains(k)) bad('rule에 모르는 칸이 있습니다: $k');
      }
    }
    if (rule['min'] != null && rule['min'] is! int) bad('rule.min은 숫자여야 합니다.');
    for (final k in const ['gu', 'near']) {
      if (rule[k] != null && !_gu.contains(rule[k])) bad('rule.$k에 모르는 구가 있습니다.');
    }
    for (final k in const ['ask', 'need', 'soft', 'any', 'bar']) {
      if (rule[k] != null && !_isTexts(rule[k])) bad('rule.$k는 목록이어야 합니다.');
    }
    if (rule['months'] case final Object m) {
      if (m is! List || m.length != 2 || m.any((n) => n is! int || n < 1 || n > 12)) bad('rule.months는 [7, 12] 같은 두 달이어야 합니다.');
    }
  });
  if (youth is List) {
    final ids = {for (final s in youth) if (s is Json) s['id']};
    for (final s in youth.whereType<Json>()) {
      if (s['conflict'] != null && !ids.contains(s['conflict'])) problems.add('청년 ${s['id']} ${s['name']}: conflict가 가리키는 지원이 없습니다.');
    }
  }
  return problems;
}

/// "더 고르기"의 자료(extra.json)를 검사합니다. [groups]를 넘기면 모르는 묶음도, [icons]를 넘기면 없는 아이콘도 찾습니다.
List<String> checkExtra(Object? extra, {Set<String>? groups, Set<String>? icons}) {
  if (extra is! List) return ['더 고르기 자료가 목록이 아닙니다.'];
  final problems = <String>[], ids = <Object?>{};
  for (final (i, s) in extra.indexed) {
    if (s is! Json) {
      problems.add('더 고르기 ${i + 1}번째: 모양이 다릅니다.');
      continue;
    }
    void bad(String what) => problems.add('더 고르기 ${s['id'] ?? '${i + 1}번째'} ${s['name'] ?? ''}: $what');
    if (s['id'] is! int || !ids.add(s['id'])) bad('번호가 없거나 겹칩니다.');
    for (final k in const ['group', 'name', 'short', 'icon', 'get', 'when']) {
      if (s[k] is! String || (s[k] as String).trim().isEmpty) bad('$k 칸이 비어 있습니다.');
    }
    if (groups != null && !groups.contains(s['group'])) bad('모르는 묶음입니다: ${s['group']}');
    if (icons != null && !icons.contains(s['icon'])) bad('앱에 없는 아이콘입니다: ${s['icon']}');
    if (!const {'open', 'soon', 'closed'}.contains(s['state'])) bad('state는 open, soon, closed 가운데 하나입니다.');
    if (s['gu'] != null && !_gu.contains(s['gu'])) bad('모르는 구입니다: ${s['gu']}');
    if (s['ask'] is! List || (s['ask'] as List).isNotEmpty && !_isTexts(s['ask'])) bad('ask는 글의 목록이어야 합니다.');
    if ([s['min'], s['max']].any((n) => n != null && n is! int)) bad('나이는 숫자여야 합니다.');
    if (s['windows'] case final Object w) {
      if (w is! List || w.any((p) => p is! List || p.length != 2 || p.every((d) => d == null) || p.any((d) => d != null && !_isDate(d)))) bad('windows는 [["2027-01-04", "2027-04-30"]]처럼 적습니다.');
    }
    if (s['opens'] != null && (s['opens'] is! List || !(s['opens'] as List).every(_isDate))) bad('opens는 날짜의 목록이어야 합니다.');
    final url = s['url'] is String ? Uri.tryParse(s['url']) : null;
    if (url == null || !const {'https', 'http'}.contains(url.scheme) || !url.host.contains('.')) bad('url이 주소가 아닙니다.');
    if (s['conflict'] != null && !extra.any((o) => o is Json && o['id'] == s['conflict'])) bad('conflict가 가리키는 지원이 없습니다.');
  }
  return problems;
}

bool _isDate(Object? v) => v is String && RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(v) && (DateTime.tryParse(v)?.toIso8601String().startsWith(v) ?? false);
bool _isMedian(Object? v) =>
    v == null || v is Map && v.entries.every((e) => int.tryParse('${e.key}') != null && e.value is List && (e.value as List).length >= 6 && (e.value as List).every((n) => n is int && n > 1000000) && [for (var i = 1; i < (e.value as List).length; i++) (e.value as List)[i] > (e.value as List)[i - 1]].every((ok) => ok == true));
bool _isClosed(Object? v) => v is Map && v.entries.every((e) => RegExp(r'^b\d+$').hasMatch('${e.key}') && e.value is String && (e.value as String).trim().isNotEmpty);
bool _isTexts(Object? v) => v is List && v.every((t) => t is String && t.trim().isNotEmpty);
bool _mentions(String text, String iso) {
  final d = DateTime.parse(iso);
  return text.contains(iso) || RegExp('(?<!\\d)${d.month}/${d.day}(?!\\d)').hasMatch(text) || text.contains('${d.month}월 ${d.day}일');
}

// ── 비교 ──

/// 무엇이 바뀌면 이용자에게 알릴지. 여기 없는 칸(아이콘, 짧은 이름 등)은 바뀌어도 알리지 않습니다.
const _labels = {
  'name': '이름', 'get': '받는 것', 'when': '신청 시기와 방법', 'state': '신청 시기와 방법', 'end': '신청 시기와 방법', 'weekday': '신청 시기와 방법', 'hours': '신청 시기와 방법', 'opens': '신청 시기와 방법', //
  'url': '공식 안내 주소', 'rule': '조건', 'age': '조건', 'gu': '조건', 'live': '조건', 'job': '조건', 'jobAsk': '조건', 'income': '조건', 'med': '조건', //
  'noHouse': '조건', 'ageAsk': '조건', 'sme': '조건', 'military': '조건', 'never': '조건', 'ask': '확인할 것', 'more': '조건', 'conflict': '함께 받을 수 없는 지원',
};

/// 새 소식 한 번. added와 changed의 열쇠는 a13(청년), s7(노인복지)처럼 적습니다.
typedef Changes = ({List<String> added, Map<String, List<String>> changed, List<String> removed});

Changes compareData({required List<Json> youth, required List<Json> senior, required List<Json> oldYouth, required List<Json> oldSenior}) {
  final added = <String>[], removed = <String>[], changed = <String, List<String>>{};
  void walk(String prefix, List<Json> now, List<Json> before) {
    final old = {for (final s in before) s['id']: s}, ids = {for (final s in now) s['id']};
    for (final s in now) {
      final o = old[s['id']], key = '$prefix${s['id']}';
      if (o == null) {
        added.add(key);
        continue;
      }
      final what = {
        for (final MapEntry(key: k, value: label) in _labels.entries)
          if (k == 'more' ? _limitsChanged(s[k], o[k]) : '${s[k]}' != '${o[k]}') label,
      };
      if (what.isNotEmpty) changed[key] = [...what];
    }
    removed.addAll([for (final s in before) if (!ids.contains(s['id'])) '$prefix${s['id']}']);
  }

  walk('a', youth, oldYouth);
  walk('s', senior, oldSenior);
  return (added: added, changed: changed, removed: removed);
}

/// 전부터 묻던 조건의 기준(금액, 기간, 날짜, 이력)이 바뀌었는지. 새로 묻기 시작한 것이나 적는 방법만 달라진 것은 조건이 바뀐 것이 아닙니다.
bool _limitsChanged(Object? now, Object? before) {
  Map<Object?, String> limits(Object? more) => {for (final c in more is List ? more.whereType<Json>() : const <Json>[]) c['q']: '${[c['min'], c['max'], c['date'], c['bar']]}'};
  final a = limits(now), b = limits(before);
  return b.keys.any((q) => a.containsKey(q) && a[q] != b[q]);
}

/// 다음 버전 이름. 날짜를 쓰고, 같은 날 또 올리면 .2, .3을 붙입니다.
String nextVersion(String date, String? before) {
  if (before == null || !before.startsWith(date)) return date;
  final n = before.length > date.length ? int.parse(before.substring(date.length + 1)) : 1;
  return '$date.${n + 1}';
}

/// [a]가 [b]보다 새 버전인지.
bool isNewer(String a, String b) {
  (String, int) parts(String v) => v.length > 10 ? (v.substring(0, 10), int.tryParse(v.substring(11)) ?? 0) : (v, 1);
  final (da, na) = parts(a);
  final (db, nb) = parts(b);
  return da != db ? da.compareTo(db) > 0 : na > nb;
}

const updateFormat = 1;

/// 앱이 받아 가는 파일의 내용.
Json makeUpdate({required Json meta, required List<Json> youth, required List<Json> senior, List<Json> extra = const [], required Json guide}) =>
    {'format': updateFormat, ...meta, 'youth': youth, 'senior': senior, 'extra': extra, 'guide': guide};

/// 받은 파일을 써도 되는지. 잘못된 곳이 있으면 통째로 쓰지 않습니다.
List<String> checkUpdate(Object? data) {
  if (data is! Json) return ['모양이 다릅니다.'];
  final guide = data['guide'];
  return [
    if (data['format'] != updateFormat) '이 앱이 읽을 수 없는 형식입니다.',
    if (data['version'] is! String || !RegExp(r'^\d{4}-\d{2}-\d{2}(\.\d+)?$').hasMatch(data['version'])) 'version이 날짜가 아닙니다.',
    if (!_isDate(data['checkedAt'])) 'checkedAt이 날짜가 아닙니다.',
    if (data['news'] is! List) 'news가 목록이 아닙니다.',
    if (guide is Json && guide['closed'] != null && !_isClosed(guide['closed'])) 'closed는 {"b11": "2026년은 마감"}처럼 번호와 글입니다.',
    if (guide is Json && !_isMedian(guide['median'])) 'median은 연도마다 1인 가구부터 커지는 금액이어야 합니다.',
    if (guide is! Json || guide['todos'] is! List || (guide['todos'] as List).length != 4 || guide['events'] is! List) 'guide의 모양이 다릅니다.',
    ...checkData(youth: data['youth'], senior: data['senior']),
    if (data['extra'] != null) ...checkExtra(data['extra']),
  ];
}
