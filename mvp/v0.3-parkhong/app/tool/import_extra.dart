// 팀 표에서 "더 고르기"의 혜택을 가져와 assets/data/extra.json을 만듭니다. (gwangcle 폴더에서)
//
//   dart run tool/import_extra.dart ../../llm_04_p2_team02/data/list.csv
//
// 내용은 팀 표에서 고칩니다. 가져온 뒤 tool/update_data.dart로 새 버전을 만듭니다.
import 'dart:convert';
import 'dart:io';

import 'team_list.dart';

void main(List<String> args) {
  if (args.length != 1 || !File(args.single).existsSync() || !Directory('assets/data').existsSync()) {
    stderr.writeln('gwangcle 폴더에서 팀 표의 위치를 적어 실행하세요. 예: dart run tool/import_extra.dart ../../llm_04_p2_team02/data/list.csv');
    exitCode = 1;
    return;
  }
  // 팀 표에 아직 없는 것은 tool/extra_app.json에 적어 둡니다. 팀 표에 들어가면 여기서 지웁니다.
  final items = [...convertTeamList(File(args.single).readAsStringSync()), ...(jsonDecode(File('tool/extra_app.json').readAsStringSync()) as List).cast<Map<String, dynamic>>()];
  for (final MapEntry(:key, :value) in {...teamGroups, ...appGroups}.entries) {
    final list = [for (final x in items) if (x['group'] == key) x];
    stdout.writeln('$value ${list.length}건 (신청 가능 ${list.where((x) => x['state'] == 'open').length}, 예정 ${list.where((x) => x['state'] == 'soon').length}, 마감 ${list.where((x) => x['state'] == 'closed').length})');
  }
  File('assets/data/extra.json').writeAsStringSync('${const JsonEncoder.withIndent(' ').convert(items)}\n');
  stdout.writeln('모두 ${items.length}건, 공고를 직접 열어 본 것 ${items.where((x) => x['read'] != null).length}건 (일부만 ${items.where((x) => x['read'] == 'part').length}건)');
}
