// 매주 자료 업데이트. assets/data의 JSON을 고친 뒤 실행합니다. (gwangcle 폴더에서)
//
//   dart run tool/update_data.dart --check     잘못된 곳만 찾고, 아무것도 바꾸지 않음
//   dart run tool/update_data.dart             지난번과 비교해서 새 버전을 만듦
//   dart run tool/update_data.dart --part      몇 건만 고쳤을 때. 자료 전체를 확인한 날은 바꾸지 않음
//   dart run tool/update_data.dart --checked   내용은 그대로이고, 다시 확인한 날만 오늘로 바꿈
//
// 날짜를 정하려면 --date=2027-01-04
import 'dart:convert';
import 'dart:io';

import 'package:gwangcle/domain/data_check.dart';
import 'package:gwangcle/domain/json.dart';
import 'package:gwangcle/ui/icon_paths.dart';

import 'team_list.dart';

const _pretty = JsonEncoder.withIndent(' ');

void main(List<String> args) {
  final data = Directory('assets/data');
  if (!data.existsSync()) return _stop('gwangcle 폴더에서 실행해 주세요.');
  dynamic read(String name) {
    try {
      return jsonDecode(File('${data.path}/$name.json').readAsStringSync());
    } on FormatException catch (e) {
      return _stop('$name.json을 읽을 수 없습니다. 쉼표나 따옴표를 확인하세요.\n  ${e.message} (글자 ${e.offset})');
    }
  }

  void write(String name, Object value) => File('${data.path}/$name.json').writeAsStringSync('${_pretty.convert(value)}\n');

  final youth = (read('youth') as List).cast<Json>(), senior = (read('senior') as List).cast<Json>();
  final extra = (read('extra') as List).cast<Json>(), guide = read('guide') as Json, meta = read('meta') as Json;
  final icons = iconPaths.keys.toSet();
  final problems = [...checkData(youth: youth, senior: senior, icons: icons, strict: true), ...checkExtra(extra, groups: {...teamGroups.keys, ...appGroups.keys}, icons: icons)];
  if (problems.isNotEmpty) return _stop('고칠 곳이 ${problems.length}개 있습니다. 아무것도 바꾸지 않았습니다.\n${problems.map((p) => '  - $p').join('\n')}');
  stdout.writeln('자료 검사: 청년 ${youth.length}건, 노인복지 ${senior.length}건, 더 고르기 ${extra.length}건. 잘못된 곳이 없습니다.');
  if (args.contains('--check')) return;

  final date = args.where((a) => a.startsWith('--date=')).map((a) => a.substring(7)).firstOrNull ?? DateTime.now().toIso8601String().substring(0, 10);
  if (DateTime.tryParse(date) == null || date.length != 10) return _stop('날짜는 --date=2027-01-04처럼 적어 주세요.');

  final file = File('web/data/update.json');
  final before = file.existsSync() ? jsonDecode(file.readAsStringSync()) as Json : null;
  var news = false;
  if (before != null) {
    final c = compareData(youth: youth, senior: senior, oldYouth: (before['youth'] as List).cast(), oldSenior: (before['senior'] as List).cast());
    final names = {for (final s in youth) 'a${s['id']}': s['name'], for (final s in senior) 's${s['id']}': s['name']};
    final old = {for (final s in before['youth']) 'a${s['id']}': s['name'], for (final s in before['senior']) 's${s['id']}': s['name']};
    final nothing = c.added.isEmpty && c.changed.isEmpty && c.removed.isEmpty;
    final same = jsonEncode([before['youth'], before['senior'], before['extra'], before['guide']]) == jsonEncode([youth, senior, extra, guide]);
    if (nothing && !args.contains('--checked') && same) {
      stdout.writeln('지난번과 달라진 것이 없습니다. 다시 확인한 날만 바꾸려면 --checked를 붙이세요.');
      return;
    }
    if (c.added.isNotEmpty) stdout.writeln('\n새로 넣은 지원 ${c.added.length}건\n${c.added.map((k) => '  + ${names[k]}').join('\n')}');
    if (c.changed.isNotEmpty) stdout.writeln('\n바뀐 지원 ${c.changed.length}건\n${c.changed.entries.map((e) => '  * ${names[e.key]}: ${e.value.join(', ')}').join('\n')}');
    if (c.removed.isNotEmpty) stdout.writeln('\n빠진 지원 ${c.removed.length}건 (실수로 지운 것이 아닌지 꼭 확인하세요)\n${c.removed.map((k) => '  - ${old[k]}').join('\n')}');

    for (final (list, prefix) in [(youth, 'a'), (senior, 's')]) {
      for (final s in list) {
        if (c.added.contains('$prefix${s['id']}')) s['added'] ??= date;
      }
    }
    news = !nothing;
    if (c.added.isNotEmpty || c.changed.isNotEmpty) {
      meta['news'] = [
        {'date': date, 'version': nextVersion(date, before['version']), if (c.added.isNotEmpty) 'added': c.added, if (c.changed.isNotEmpty) 'changed': c.changed},
        ...(meta['news'] as List).take(7),
      ];
    }
  }
  // 이용자에게 알릴 내용은 그대로이고 앱이 쓰는 칸만 고쳤으면, 원문을 다시 확인한 날은 바꾸지 않습니다.
  final silent = before != null && !news && !args.contains('--checked');
  meta['version'] = nextVersion(date, before?['version']);
  if (!silent && !args.contains('--part')) meta['checkedAt'] = date;
  if (before == null) meta['version'] = nextVersion(date, null);

  final update = makeUpdate(meta: meta, youth: youth, senior: senior, extra: extra, guide: guide), wrong = checkUpdate(jsonDecode(jsonEncode(update)));
  if (wrong.isNotEmpty) return _stop('만든 파일이 검사를 통과하지 못했습니다. 아무것도 바꾸지 않았습니다.\n${wrong.join('\n')}');
  write('youth', youth);
  write('senior', senior);
  write('meta', meta);
  file
    ..parent.createSync(recursive: true)
    ..writeAsStringSync(jsonEncode(update));
  stdout.writeln('\n새 버전 ${meta['version']}을 만들었습니다. flutter test를 돌린 뒤 커밋하고, 웹을 다시 배포하면 앱이 받아 갑니다.');
}

void _stop(String message) {
  stderr.writeln(message);
  exit(1);
}
