// 매주 원문 확인. 지원마다 적힌 공식 주소를 한 번씩 열어, 지난번과 달라진 곳을 찾아 줍니다. (gwangcle 폴더에서)
//
//   dart run tool/check_sources.dart
//
// 결과는 updates/날짜.md에 적힙니다. 자료는 바꾸지 않습니다. 바뀐 원문을 사람이 읽고 assets/data를 고칩니다.
// 광주시와 구청 누리집은 해외 접속을 막는 곳이 있어, 한국에 있는 컴퓨터에서 실행해야 합니다.
import 'dart:convert';
import 'dart:io';

import 'package:gwangcle/domain/json.dart';

const _remember = 'tool/sources.json'; // 지난번에 본 내용의 요약
const _browser = 'Mozilla/5.0 (compatible; weekly-check)';

Future<void> main(List<String> args) async {
  if (!Directory('assets/data').existsSync()) {
    stderr.writeln('gwangcle 폴더에서 실행해 주세요.');
    exit(1);
  }
  final pages = <String, List<String>>{}; // 주소 → 지원 이름
  for (final (file, kind) in const [('youth', '청년'), ('senior', '노인복지')]) {
    for (final s in (jsonDecode(File('assets/data/$file.json').readAsStringSync()) as List).cast<Json>()) {
      (pages[s['url']] ??= []).add('$kind ${s['id']}. ${s['name']}');
    }
  }
  final memory = File(_remember);
  final before = memory.existsSync() ? (jsonDecode(memory.readAsStringSync()) as Json) : <String, dynamic>{};
  final now = {...before}, today = DateTime.now().toIso8601String().substring(0, 10);
  final changed = <String>[], failed = <String>[], fresh = <String>[];
  final client = HttpClient()
    ..connectionTimeout = const Duration(seconds: 15)
    ..userAgent = _browser;

  stdout.writeln('공식 주소 ${pages.length}곳을 확인합니다. 누리집에 부담이 가지 않게 한 곳씩 천천히 엽니다.');
  for (final (i, MapEntry(key: url, value: names)) in pages.entries.indexed) {
    stdout.write('\r${i + 1}/${pages.length} ');
    final label = '${names.join(', ')}\n  $url';
    try {
      final lines = await _read(client, Uri.parse(url));
      final old = strings(before[url]?['lines']);
      if (old.isEmpty) {
        fresh.add(label);
      } else {
        final plus = lines.where((l) => !old.contains(l)).take(6), minus = old.where((l) => !lines.contains(l)).take(6);
        if (plus.isNotEmpty || minus.isNotEmpty) {
          changed.add('$label\n${[for (final l in minus) '  - 전: $l', for (final l in plus) '  - 지금: $l'].join('\n')}');
        }
      }
      now[url] = {'date': today, 'lines': lines};
    } on Object catch (e) {
      failed.add('$label\n  - ${e is _Closed ? e.reason : '열리지 않음 (${e.runtimeType})'}');
    }
    await Future<void>.delayed(const Duration(milliseconds: 700));
  }
  client.close(force: true); // 열리지 않은 곳의 연결이 남아 있으면 끝나지 않습니다.

  final gone = before.keys.where((u) => !pages.containsKey(u)).toList();
  gone.forEach(now.remove);
  memory.writeAsStringSync('${const JsonEncoder.withIndent(' ').convert(now)}\n');
  String part(String title, List<String> items, String none) => '## $title ${items.length}곳\n\n${items.isEmpty ? '$none\n' : items.map((t) => '- [ ] $t\n').join()}\n';
  final report = File('updates/$today.md')..parent.createSync(recursive: true);
  report.writeAsStringSync('# $today 원문 확인\n\n'
      '${part('바뀐 곳', changed, '없습니다.')}'
      '${part('열리지 않은 곳', failed, '없습니다.')}'
      '${fresh.isEmpty ? '' : part('처음 확인한 곳', fresh, '')}'
      '## 새 지원 찾기\n\n자동으로 찾지 않습니다. 아래를 보고 새 공고를 확인하세요.\n\n'
      '- [ ] 광주청년 통합플랫폼 https://youth.jeonnam-gwangju.go.kr\n- [ ] 복지로 https://www.bokjiro.go.kr\n- [ ] 광주광역시 https://www.gwangju.go.kr\n\n'
      '## 다음에 할 일\n\n1. 위의 원문을 읽고 `assets/data`의 JSON을 고칩니다.\n2. `dart run tool/update_data.dart`\n3. `flutter test`\n');
  stdout.writeln('\r바뀐 곳 ${changed.length}, 열리지 않은 곳 ${failed.length}, 처음 확인한 곳 ${fresh.length}. ${report.path}를 보세요.');
}

class _Closed implements Exception {
  _Closed(this.reason);
  final String reason;
}

/// 화면에 보이는 글 가운데 신청과 관련된 줄만 남깁니다. 조회수나 오늘 날짜처럼 늘 바뀌는 것은 뺍니다.
Future<List<String>> _read(HttpClient client, Uri url) async {
  final res = await (await client.getUrl(url)).close().timeout(const Duration(seconds: 25));
  if (res.statusCode != 200) throw _Closed('열리지 않음 (${res.statusCode})');
  final bytes = <int>[];
  await for (final part in res.timeout(const Duration(seconds: 25))) {
    bytes.addAll(part);
    if (bytes.length > 3000000) break;
  }
  return pickLines(utf8.decode(bytes, allowMalformed: true));
}

final _about = RegExp(r'신청|접수|모집|지원|대상|기간|마감|금액|만 ?원|소득|나이|세 ?(이상|이하|미만|~)|문의|\d{2,4}[.\-/년] ?\d{1,2}[.\-/월] ?\d{1,2}');
final _noise = RegExp(r'조회|방문자|copyright|저작권|개인정보|이전글|다음글|로그인|현재 (시각|시간)', caseSensitive: false);

List<String> pickLines(String html) {
  final text = html
      .replaceAll(RegExp(r'<(script|style|noscript|header|footer|nav)\b[\s\S]*?</\1>', caseSensitive: false), ' ')
      .replaceAll(RegExp(r'<!--[\s\S]*?-->'), ' ')
      .replaceAll(RegExp(r'<(br|/p|/div|/li|/tr|/dd|/dt|/h\d|/th)\b[^>]*>', caseSensitive: false), '\n')
      .replaceAll(RegExp(r'<[^>]+>'), ' ')
      .replaceAll('&nbsp;', ' ')
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>');
  final seen = <String>{};
  return [
    for (final raw in text.split('\n'))
      if (raw.replaceAll(RegExp(r'\s+'), ' ').trim() case final line when line.length > 5 && line.length < 300 && _about.hasMatch(line) && !_noise.hasMatch(line) && seen.add(line)) line,
  ].take(200).toList();
}
