/// assets/data에 있는 지원 자료. 내용을 고칠 때는 JSON만 고치면 됩니다.
library;

import 'dart:convert';

import 'package:flutter/services.dart';

import 'data_check.dart';
import 'json.dart';

export 'json.dart';

/// 자료를 한 번 새로 올린 기록.
class News {
  News(Json j)
      : date = DateTime.parse(j['date']),
        version = j['version'],
        added = strings(j['added']),
        changed = {for (final e in (j['changed'] as Map? ?? const {}).entries) e.key as String: strings(e.value)};
  final DateTime date;

  /// 이 내용이 처음 들어간 자료의 버전. 예전 소식에는 없습니다.
  final String? version;

  /// 새로 넣은 지원과, 바뀐 지원의 바뀐 칸. 열쇠는 a13(청년), s7(노인복지)입니다.
  final List<String> added;
  final Map<String, List<String>> changed;
}

/// 같은 날 여러 번 올린 소식을 하루로 모읍니다. 지원마다 한 번만, 바뀐 칸은 모두 합쳐서 나옵니다.
List<News> newsByDay(List<News> all) {
  final days = <DateTime, News>{};
  for (final n in all) {
    final day = days.putIfAbsent(n.date, () => News({'date': n.date.toIso8601String(), 'added': <String>[]}));
    day.added.addAll(n.added.where((k) => !day.added.contains(k)));
    n.changed.forEach((k, what) => day.changed.update(k, (old) => {...old, ...what}.toList(), ifAbsent: () => what));
  }
  for (final n in days.values) {
    n.changed.removeWhere((k, _) => n.added.contains(k)); // 새로 들어온 지원은 바뀐 지원에 또 적지 않음
  }
  return [...days.values];
}

class CultureEvent {
  CultureEvent(Json j)
      : id = j['id'],
        name = j['name'],
        icon = j['icon'],
        get = j['get'],
        when = j['when'],
        url = j['url'];
  final String id, name, icon, get, when, url;
}

class Catalog {
  Catalog({required this.youth, required this.senior, required this.todos, required this.events, this.median = const {}, this.closedLife = const {}, this.extra = const [], this.version = '2026-12-28', DateTime? checkedAt, this.news = const []})
      : checkedAt = checkedAt ?? DateTime(2026, 12, 28);

  /// 받은 자료로 만듭니다. 먼저 [checkUpdate]로 검사해야 합니다.
  factory Catalog.fromUpdate(Json j) => Catalog(
        version: j['version'],
        checkedAt: DateTime.parse(j['checkedAt']),
        news: [for (final n in j['news'] as List) News(n as Json)],
        youth: (j['youth'] as List).cast<Json>(),
        senior: (j['senior'] as List).cast<Json>(),
        todos: [for (final stage in j['guide']['todos'] as List) (stage as List).cast<String>()],
        events: [for (final e in j['guide']['events'] as List) CultureEvent(e as Json)],
        extra: (j['extra'] as List? ?? const []).cast<Json>(),
        closedLife: (j['guide']['closed'] as Map? ?? const {}).cast(),
        median: {for (final MapEntry(:key, :value) in (j['guide']['median'] as Map? ?? const {}).entries) int.parse(key): (value as List).cast<int>()},
      );

  /// "더 고르기"의 혜택 83건 (원본: 팀 저장소 data/list.csv, 박준영 조사). tool/import_extra.dart로 가져옵니다.
  final List<Json> extra;

  /// 접수가 끝난 가족·육아와 소상공인 지원. 번호(b11)와, 언제 왜 끝났는지. 이 지원들은 코드에 적혀 있어서 자료에서는 닫기만 합니다.
  final Map<String, String> closedLife;

  /// 연도별 기준 중위소득. 1인 가구부터 차례로, 한 달에 몇 원인지.
  final Map<int, List<int>> median;

  /// 자료의 버전(올린 날)과, 공고를 마지막으로 확인한 날.
  final String version;
  final DateTime checkedAt;

  /// 최근에 올린 기록. 새 것이 앞에 옵니다.
  final List<News> news;

  /// 청년·정착 30건 (원본: 팀 저장소 이서림/광주_정착지원_30건.md)
  final List<Json> youth;

  /// 노인복지 41건 (원본: 팀 저장소 박홍/agent/노인복지_지원.csv)
  final List<Json> senior;

  /// 이사 단계마다 할 일.
  final List<List<String>> todos;
  final List<CultureEvent> events;

  /// 웹에서는 자료를 인터넷으로 받으므로, 끊기면 잠깐 쉬었다가 두 번까지 더 받아 봅니다.
  static Future<Catalog> load({AssetBundle? bundle, Duration pause = const Duration(seconds: 1)}) async {
    final b = bundle ?? rootBundle;
    Future<dynamic> read(String name, [int left = 2]) async {
      try {
        return jsonDecode(await b.loadString('assets/data/$name.json', cache: false));
      } on Object {
        if (left == 0) rethrow;
        await Future<void>.delayed(pause);
        return read(name, left - 1);
      }
    }

    final (youth, senior, extra, guide, meta) = await (read('youth'), read('senior'), read('extra'), read('guide'), read('meta')).wait;
    return Catalog.fromUpdate(makeUpdate(meta: meta, youth: (youth as List).cast(), senior: (senior as List).cast(), extra: (extra as List).cast(), guide: guide));
  }
}
