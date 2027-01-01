// 매주 자료 업데이트: 자료 검사, 지난번과 비교, 앱에서 새 자료 받기.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/daily.dart';
import 'package:gwangcle/domain/data_check.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/state/updater.dart';
import 'package:gwangcle/ui/icon_paths.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

Json load(String path) => jsonDecode(File(path).readAsStringSync()) as Json;

/// 1월 4일에 새 지원 하나가 들어오고 청년13통장의 신청 시기가 바뀐 자료.
Json nextWeek() {
  final j = load('web/data/update.json'), youth = (j['youth'] as List).cast<Json>();
  final base = youth.firstWhere((s) => s['id'] == 20);
  return {
    ...j,
    'version': '2027-01-04',
    'checkedAt': '2027-01-04',
    'youth': [
      for (final s in youth) s['id'] == 21 ? {...s, 'when': '2027년은 2/1부터'} : s,
      {...base, 'id': 31, 'name': '가상 새 지원', 'short': '새 지원', 'added': '2027-01-04'},
    ],
    'news': [
      {
        'date': '2027-01-04',
        'added': ['a31'],
        'changed': {
          'a21': ['신청 시기와 방법'],
        },
      },
    ],
  };
}

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  group('자료 검사', () {
    test('지금 자료에 잘못된 곳이 없고, 앱이 받아 가는 파일과 같다', () {
      final update = load('web/data/update.json');
      expect(checkData(youth: catalog.youth, senior: catalog.senior, icons: iconPaths.keys.toSet(), strict: true), isEmpty);
      expect(checkUpdate(update), isEmpty);
      // 자료만 고치고 tool/update_data.dart를 돌리지 않으면 여기서 걸림
      expect([update['version'], jsonEncode(update['youth']), jsonEncode(update['senior'])], [catalog.version, jsonEncode(catalog.youth), jsonEncode(catalog.senior)], reason: 'dart run tool/update_data.dart를 실행하세요.');
    });

    test('흔한 실수를 찾아 준다', () {
      Json change(Json by) => {...catalog.youth.first, ...by};
      final wrong = <String, Json>{
        'name 칸이 비어': change({'name': ''}),
        '주소가 아닙니다': change({'url': 'www.gwangju.go.kr'}),
        '없는 아이콘': change({'icon': 'unicorn'}),
        '모르는 분야': change({'field': 'house'}),
        'state는': change({'state': '모집중'}),
        'end는 날짜': change({'end': '2027.1.5'}),
        '모르는 구': change({'gu': '북'}),
        'age는': change({'age': [39, 19]}),
        '모르는 칸 이름': change({'whne': '상시'}),
        'when 글에 없습니다': change({'opens': ['2026-05-05']}),
        '가리키는 지원이 없': change({'conflict': 999}),
      };
      wrong.forEach((text, s) {
        final found = checkData(youth: [s, ...catalog.youth.skip(1)], senior: catalog.senior, icons: iconPaths.keys.toSet(), strict: true);
        expect(found, contains(contains(text)), reason: text);
      });
      expect(checkData(youth: [...catalog.youth, catalog.youth.first], senior: catalog.senior), contains(contains('id가 겹칩니다')));
      expect(checkData(youth: null, senior: const []), hasLength(2));
    });

    test('지난번과 비교해 새것, 바뀐 것, 빠진 것을 찾는다. 아이콘만 바뀐 것은 알리지 않는다', () {
      final c = compareData(
        youth: [
          {...catalog.youth[0], 'icon': 'home'},
          {...catalog.youth[1], 'get': '달라짐', 'end': '2027-02-01'},
          {...catalog.youth[2], 'id': 99},
        ],
        senior: catalog.senior,
        oldYouth: catalog.youth.take(3).toList(),
        oldSenior: catalog.senior,
      );
      expect(c.added, ['a99']);
      expect(c.removed, ['a${catalog.youth[2]['id']}']);
      expect(c.changed, {'a${catalog.youth[1]['id']}': ['받는 것', '신청 시기와 방법']});
    });

    test('버전은 날짜로, 같은 날 또 올리면 번호를 붙인다', () {
      expect(nextVersion('2027-01-04', '2026-12-30.2'), '2027-01-04');
      expect(nextVersion('2027-01-04', '2027-01-04'), '2027-01-04.2');
      expect(nextVersion('2027-01-04', '2027-01-04.9'), '2027-01-04.10');
      expect([isNewer('2027-01-04', '2026-12-30.2'), isNewer('2027-01-04.10', '2027-01-04.9'), isNewer('2027-01-04', '2027-01-04'), isNewer('2026-12-28', '2027-01-04.2')], [true, true, false, false]);
    });
  });

  group('앱에서 받기', () {
    final jan5 = DateTime(2027, 1, 5);

    test('담은 뒤에 바뀐 것만 바뀌었다고 한다', () {
      AppState at(DateTime day, {MemoryStore? store}) => appState(catalog, today: day, store: store).state..answers = examples[0].$2()..apply();
      // 자료가 바뀐 날(12월 30일)에 담아도, 이미 바뀐 자료를 보고 담은 것이므로 나오지 않음
      for (final day in [DateTime(2026, 12, 30), DateTime(2027, 1, 2)]) {
        final s = at(day);
        for (final id in ['a3', 'a6', 'a12']) {
          final x = s.result!.find(id);
          s.move(x, Stage.picked);
          expect(s.changesOf(x, after: s.progressOf(x)), isEmpty, reason: '$id $day');
        }
      }
      final s = at(DateTime(2026, 12, 30)), x = s.result!.find('a3');
      expect(s.changesOf(x), ['신청 시기와 방법']); // 지원 화면의 "최근에 바뀐 내용"은 그대로
      // 예전 버전을 보고 담았으면 나옴. 버전을 적지 않던 때에 담은 것은 날짜로 가림
      expect(s.changesOf(x, after: Progress(Stage.picked, since: DateTime(2026, 12, 30), data: '2026-12-30.7')), ['신청 시기와 방법']);
      expect(s.changesOf(x, after: Progress(Stage.picked, since: DateTime(2026, 12, 30))), isEmpty);
      expect(s.changesOf(x, after: Progress(Stage.picked, since: DateTime(2026, 12, 29))), ['신청 시기와 방법']);
      expect(Progress.fromJson(Progress(Stage.picked, since: DateTime(2026, 12, 30), data: '2026-12-30.8').toJson()).data, '2026-12-30.8');
    });

    test('확인한 뒤에 고친 지원은 고친 날도 적는다', () {
      final s = appState(catalog, today: DateTime(2026, 12, 30)).state..answers = examples[0].$2()..apply();
      expect(s.checkedText(s.result!.find('a3')), '2026년 12월 28일에 확인하고 12월 31일에 고친 내용이에요.');
      expect(s.checkedText(s.result!.find('a20')), '2026년 12월 28일에 확인한 내용이에요.');
    });

    test('새 자료를 받아 두고, 누르면 바꾸고, 다음에 켜면 바로 쓴다', () async {
      final store = MemoryStore();
      final s = appState(catalog, today: jan5, store: store, fetchUpdate: () async => nextWeek()).state
        ..answers = examples[2].$2()
        ..apply();
      s.move(s.result!.find('a21'), Stage.applying);
      await s.lookForUpdate();
      expect(s.catalog.version, catalog.version); // 보고 있는 화면을 갑자기 바꾸지 않음
      expect(s.waitingCount, 1);
      s.useUpdate();
      expect((s.catalog.version, s.waiting), ('2027-01-04', null));
      expect(s.todayPick, isNotNull);
      expect(s.changesOf(s.result!.find('a21')), ['신청 시기와 방법']);
      s.remove(s.result!.find('a21'));
      expect((s.todayPick!.kind, s.todayPick!.item.name), (DailyKind.fresh, '가상 새 지원'));

      expect(appState(catalog, today: jan5, store: store).state.catalog.version, '2027-01-04');
    });

    test('옛 자료, 잘못된 자료, 인터넷 오류면 있던 자료를 그대로 쓴다', () async {
      final bad = <String, Json?>{
        '인터넷 오류': null,
        '같은 버전': load('web/data/update.json'),
        '빈 목록': {...nextWeek(), 'youth': []},
        '모르는 형식': {...nextWeek(), 'format': 2},
        '잘못된 칸': {...nextWeek(), 'senior': [{'id': 1}]},
        '다른 내용': {'error': 'x'},
      };
      for (final MapEntry(key: name, value: data) in bad.entries) {
        final store = MemoryStore();
        final s = appState(catalog, today: jan5, store: store, fetchUpdate: () async => data).state
          ..answers = examples[0].$2()
          ..apply();
        await s.lookForUpdate();
        expect((s.waiting, store.data), (null, null), reason: name);
      }
    });

    test('하루에 두 번까지만 묻고, 실패했으면 다음에 다시 묻는다', () async {
      var asked = 0, now = jan5;
      Json? answer;
      final s = appState(catalog, clock: () => now, fetchUpdate: () async {
        asked++;
        return answer;
      }).state;
      await s.lookForUpdate();
      answer = load('web/data/update.json');
      await s.lookForUpdate();
      await s.lookForUpdate();
      expect(asked, 2);
      now = now.add(const Duration(hours: 13));
      await s.lookForUpdate();
      expect(asked, 3);
    });

    test('받아 온 글을 읽고, 오류나 HTML이면 null', () async {
      Future<Json?> get(http.Response r) => updateFrom(client: MockClient((_) async => r), url: Uri.parse('https://example.com/data/update.json'))();
      expect((await get(http.Response.bytes(utf8.encode(jsonEncode(nextWeek())), 200)))!['version'], '2027-01-04');
      expect(await get(http.Response('없음', 404, headers: const {'content-type': 'text/plain; charset=utf-8'})), isNull);
      expect(await get(http.Response('<html></html>', 200)), isNull);
    });

    testWidgets('새 자료가 오면 알림줄이 나오고, 누르면 새 소식에서 볼 수 있다', (t) async {
      setScreen(t, const Size(320, 700), text: 1.3);
      final (:state, opened: _) = appState(catalog, today: jan5, fetchUpdate: () async => nextWeek());
      await pumpMain(t, state, examples[2].$2());
      await state.lookForUpdate();
      await t.pumpAndSettle();
      await tapOn(t, word('나에게 맞는 새 지원이 1건 왔어요'));
      expect(word('나에게 맞는 새 지원이 1건 왔어요'), findsNothing);
      await tapOn(t, profile);
      await t.scrollUntilVisible(find.bySemanticsLabel('새 소식 보기'), 300, scrollable: find.byType(Scrollable).last);
      await tapOn(t, find.bySemanticsLabel('새 소식 보기'));
      expect(word('가상 새 지원'), findsOneWidget);
      expect(word('바뀐 것: 신청 시기와 방법'), findsOneWidget);
      await tapOn(t, word('국민취업지원제도'));
      expect(word('최근에 바뀐 내용'), findsOneWidget);
      await t.scrollUntilVisible(wordHas('2027년 1월 4일에 확인한 내용이에요.'), 300, scrollable: find.byType(Scrollable).last);
      expect(wordHas('2027년 1월 4일에 확인한 내용이에요.'), findsOneWidget);
    });
  });
}
