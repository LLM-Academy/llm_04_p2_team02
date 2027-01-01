// "더 살펴볼 혜택"의 목록을 공공데이터 API에서 받아 web/data/benefits.json을 만듭니다. (gwangcle 폴더에서)
//
//   dart run tool/fetch_benefits.dart            받아서 만듦
//   dart run tool/fetch_benefits.dart --check    키와 연결만 봄 (한 건)
//   dart run tool/fetch_benefits.dart --from=파일   tool/공공데이터_받기.html로 받은 파일로 만듦 (키가 필요 없음)
//
// 키는 앱이나 저장소에 적지 않습니다. 내 컴퓨터에서는 환경 변수 DATA_GO_KR_KEY로 넘기고,
// 클라우드 작업 환경에서는 비밀 칸(Network secrets)에 넣어 두면 요청에 저절로 붙습니다.
import 'dart:convert';
import 'dart:io';

import 'package:gwangcle/domain/benefits.dart';
import 'package:gwangcle/domain/json.dart';

import 'gov24.dart';

const _host = 'api.odcloud.kr', _size = 1000;

Future<void> main(List<String> args) async {
  if (!Directory('assets/data').existsSync()) return _stop('gwangcle 폴더에서 실행해 주세요.');
  final client = HttpClient()
    ..findProxy = HttpClient.findProxyFromEnvironment
    ..connectionTimeout = const Duration(seconds: 20);
  final key = cleanKey(Platform.environment['DATA_GO_KR_KEY']);

  Future<Json> page(String what, int at, int size) async {
    // 환경 변수의 키는 주소에 붙이고, 비밀 칸의 키는 작업 환경이 머리글에 붙입니다. 주소는 화면이나 기록에 남기지 않습니다.
    final uri = Uri.https(_host, '/api/gov24/v3/$what', {'page': '$at', 'perPage': '$size', 'serviceKey': ?key});
    for (var left = 2;; left--) {
      try {
        final req = await client.getUrl(uri);
        if (key == null) req.headers.set('authorization', 'Infuser saved-in-the-environment');
        final res = await req.close().timeout(const Duration(seconds: 60));
        final body = await utf8.decodeStream(res);
        // -401은 앞에 "Infuser"가 없을 때, -4는 키가 등록되지 않았을 때입니다.
        if (res.statusCode == 401) throw _BadKey(noPrefix: body.contains('-401'));
        if (res.statusCode != 200) throw HttpException('응답 ${res.statusCode}');
        return jsonDecode(body) as Json;
      } on _BadKey {
        rethrow;
      } on Object {
        if (left == 0) rethrow;
        await Future<void>.delayed(const Duration(seconds: 3));
      }
    }
  }

  Future<List<Json>> all(String what) async {
    final out = <Json>[];
    for (var at = 1;; at++) {
      final j = await page(what, at, _size), data = (j['data'] as List).cast<Json>(), total = j['totalCount'] as int;
      out.addAll(data);
      stdout.writeln('  $what ${out.length} / $total');
      if (data.isEmpty || out.length >= total) return out;
      await Future<void>.delayed(const Duration(milliseconds: 300));
    }
  }

  try {
    if (args.contains('--check')) {
      final j = await page('serviceList', 1, 1);
      return stdout.writeln('연결되었습니다. 공공서비스 ${j['totalCount']}건을 받을 수 있습니다.');
    }
    final from = args.where((a) => a.startsWith('--from=')).firstOrNull?.substring(7);
    final List<Json> services, conditions;
    var now = DateTime.now(), others = 0;
    if (from == null) {
      stdout.writeln('공공데이터를 받는 중입니다.');
      services = await all('serviceList');
      conditions = await all('supportConditions');
    } else {
      final saved = jsonDecode(File(from).readAsStringSync()) as Json;
      if (saved['gov24'] != 1) return _stop('tool/공공데이터_받기.html로 받은 파일이 아닙니다.');
      services = (saved['services'] as List).cast();
      conditions = (saved['conditions'] as List).cast();
      now = DateTime.parse('${saved['savedAt']}');
      others = (saved['total'] as int) - services.length;
      stdout.writeln('${saved['savedAt']}에 받은 파일입니다. 기관 유형: ${saved['kinds']}');
      if (saved['header'] case final bool ok) stdout.writeln('키를 머리글로 보내는 방법(작업 환경의 시크릿): ${ok ? '됨' : '안 됨'}');
    }
    final known = {
      for (final f in const ['youth', 'senior', 'extra'])
        for (final s in jsonDecode(File('assets/data/$f.json').readAsStringSync()) as List) '${(s as Json)['name']}',
    };
    final today = DateTime(now.year, now.month, now.day);
    final (:items, :skipped, :agencies) = convertGov24(services, conditions, today: today, known: known);
    final file = {'format': benefitsFormat, 'updatedAt': today.toIso8601String().substring(0, 10), 'items': items};
    final ok = readBenefits(jsonDecode(jsonEncode(file)))!.length;
    stdout.writeln('\n${services.length + others}건 가운데 ${items.length}건을 넣습니다. (광주 ${items.where((i) => i['local'] == 1).length}, 전국 ${items.where((i) => i['local'] != 1).length})');
    if (others > 0) skipped.update('다른 지역', (n) => n + others, ifAbsent: () => others);
    for (final MapEntry(:key, :value) in skipped.entries) {
      stdout.writeln('  뺀 것: $key $value건');
    }
    stdout.writeln('광주로 본 기관\n${agencies.entries.map((e) => '  ${e.key} ${e.value}건').join('\n')}');
    if (ok != items.length) return _stop('앱이 읽지 못하는 것이 ${items.length - ok}건 있어서 만들지 않았습니다.');
    if (items.length < 50) return _stop('너무 적어서 만들지 않았습니다. API의 모양이 바뀌었는지 확인하세요.');
    final out = File('web/data/benefits.json')..writeAsStringSync(jsonEncode(file));
    stdout.writeln('\n${out.path} (${out.lengthSync() ~/ 1024}KB)를 만들었습니다. flutter test를 돌리고 웹을 다시 배포하세요.');
  } on _BadKey catch (e) {
    _stop(e.noPrefix
        ? '인증키 앞에 "Infuser"가 붙지 않았습니다. 작업 환경의 비밀 칸에서 api.odcloud.kr을 지우고, Prefix를 Bearer 대신 Infuser로 적어 다시 넣으세요. (docs/공공데이터_연결.md)'
        : '등록되지 않은 인증키입니다. 공공데이터포털에서 "행정안전부_대한민국 공공서비스(혜택) 정보"를 활용신청했는지, 키를 잘못 적지 않았는지 확인하세요.');
  } on Object catch (e) {
    // 오류 글에 주소가 들어 있으면 키가 보일 수 있어 가립니다.
    _stop('받지 못했습니다: ${'$e'.replaceAll(RegExp(r'serviceKey=[^&\s,)]*'), 'serviceKey=***')}');
  } finally {
    client.close(force: true);
  }
}

class _BadKey implements Exception {
  const _BadKey({required this.noPrefix});
  final bool noPrefix;
}

void _stop(String message) {
  stderr.writeln(message);
  exitCode = 1;
}
