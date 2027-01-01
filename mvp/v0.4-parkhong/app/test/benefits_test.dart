// 공공데이터에서 찾은 "더 살펴볼 혜택": 고르는 규칙, 받지 못했을 때, 카드와 목록.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/benefits.dart';
import 'package:gwangcle/domain/benefits_match.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/state/updater.dart';
import 'package:gwangcle/ui/benefits.dart';
import 'package:gwangcle/ui/common.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

Json item(String id, [Json more = const {}]) => {'id': id, 'name': '혜택 $id', 'url': 'https://www.gov.kr/$id', ...more};
Json file(List<Object?> items) => {'format': 1, 'updatedAt': '2026-12-30', 'items': items};

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  group('고르는 규칙', () {
    Answers seek({String sex = 'na', int age = 29}) => Answers(age: age, noFamily: true, pick: {Q.sex: sex, Q.live: 'yes', Q.gu: '북구', Q.job: 'none', Q.now: 'seek'});
    List<String> ids(List<Json> items, Answers a) => [for (final m in matchBenefits(readBenefits(file(items))!, a, DateTime(2026, 12, 30))) m.item.id];

    test('나이, 구, 성별, 하는 일과 가족이 어긋나면 뺀다', () {
      final items = [
        item('모두'), item('청년', {'min': 19, 'max': 39}), item('어르신', {'min': 65}), item('북구', {'gu': '북구'}), item('남구', {'gu': '남구'}), //
        item('여성', {'sex': 'f'}), item('구직', {'who': ['seek', 'student']}), item('직장인', {'who': ['work']}), item('아이', {'who': ['kid']}), item('군인', {'special': '군인'}),
      ];
      expect(ids(items, seek()), unorderedEquals(['모두', '청년', '북구', '여성', '구직'])); // 성별이 비공개이면 빼지 않음
      expect(ids(items, seek(sex: 'm')), isNot(contains('여성')));
      expect(ids(items, seek(age: 40)), isNot(contains('청년')));
      expect(ids(items, seek(age: 39)), contains('청년'));
      expect(ids(items, examples[1].$2()), allOf(contains('아이'), isNot(contains('구직'))));
    });

    test('맞은 조건이 많은 것과 광주 것이 앞에 오고, 무엇이 맞았는지 적는다', () {
      final found = matchBenefits(readBenefits(file([item('전국'), item('광주', {'local': 1}), item('딱', {'gu': '북구', 'min': 19, 'max': 39, 'who': ['seek'], 'sex': 'f'})]))!, seek(sex: 'f'), DateTime(2026, 12, 30));
      expect({for (final m in found) m.item.id: m.matched}, {'딱': ['북구', '나이', '성별', '구직 중'], '광주': ['광주'], '전국': <String>[]});
      expect([for (final m in found) m.item.id], ['딱', '광주', '전국']);
      // "만 19세 이상"처럼 어른이면 누구나인 것은 나이가 맞았다고 하지 않음
      expect(matchBenefits(readBenefits(file([item('어른', {'min': 19}), item('근로자', {'min': 18, 'max': 64})]))!, seek(), DateTime(2026, 12, 30)).expand((m) => m.matched), isEmpty);
      // 비공개이면 성별이 맞았다고 하지 않음
      expect(matchBenefits(readBenefits(file([item('여성', {'sex': 'f'})]))!, seek(), DateTime(2026, 12, 30)).single.matched, isEmpty);
    });

    test('신청이 끝난 것은 그날이 지나면 저절로 빠진다', () {
      final list = readBenefits(file([item('a', {'until': '2026-12-31'}), item('b')]))!;
      List<String> on(DateTime day) => [for (final m in matchBenefits(list, seek(), day)) m.item.id];
      expect([on(DateTime(2026, 12, 31)), on(DateTime(2027, 1, 1))], [['a', 'b'], ['b']]);
    });

    test('모양이 다르면 쓰지 않고, 한 건이 잘못되면 그 건만 뺀다', () {
      for (final bad in [null, 3, [], {'format': 2, 'items': []}, {'format': 1}]) {
        expect(readBenefits(bad), isNull, reason: '$bad');
      }
      final ok = readBenefits(file([
        item('a'), item('a'), 3, null, item('b', {'name': ''}), item('c', {'url': 'javascript:alert(1)'}), item('d', {'min': '19'}), item('e', {'who': 'seek'}), item('f', {'get': 5}), item('g'), //
      ]))!;
      expect([for (final b in ok) b.id], ['a', 'g']);
    });

    test('앱과 함께 올리는 파일은 읽을 수 있는 모양이다', () {
      expect(readBenefits(jsonDecode(File('web/data/benefits.json').readAsStringSync())), isNotNull);
    });
  });

  test('고른 답을 주소나 내용에 넣지 않고 목록만 받는다', () async {
    final sent = <http.BaseRequest>[];
    final fetch = benefitsFrom(client: MockClient((r) async {
      sent.add(r);
      return http.Response(jsonEncode(file([item('a')])), 200, headers: {'content-type': 'application/json; charset=utf-8'});
    }));
    final s = appState(catalog, fetchBenefits: fetch).state..answers = examples[2].$2()..apply();
    await s.lookForBenefits();
    expect((s.benefitsState, s.benefits.length), (BenefitsState.ready, 1));
    expect((sent.single.method, sent.single.url.path, sent.single.url.query), ('GET', '/data/benefits.json', ''));
  });

  Future<AppState> open(WidgetTester t, FetchUpdate? fetch, {List<String>? opened}) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: links) = appState(catalog, fetchBenefits: fetch);
    await pumpMain(t, state, examples[0].$2());
    await state.lookForBenefits();
    await t.pumpAndSettle();
    addTearDown(() => opened?.addAll(links));
    return state;
  }

  final card = find.byKey(const ValueKey('benefits'));

  test('함께 올리는 목록: 옛 전남과 다른 지역, 끝난 것이 없고, 예시 세 사람에게 백 건 안팎까지만 나온다', () {
    final all = readBenefits(jsonDecode(File('web/data/benefits.json').readAsStringSync()))!;
    if (all.isEmpty) return; // 연결하기 전
    expect([for (final b in all) if (RegExp('^(646|849)').hasMatch(b.id) || RegExp('전남형|전라남도|도내|순천|강진|경기도').hasMatch('${b.name} ${b.by}')) b.name], isEmpty);
    expect([for (final b in all) if (!Uri.parse(b.url).host.endsWith('gov.kr')) b.url], isEmpty);
    for (final (name, make) in examples) {
      final found = matchBenefits(all, make(), DateTime(2026, 12, 30));
      expect([found.length, found.where((m) => m.item.local).length], [inInclusiveRange(20, 120), greaterThan(5)], reason: name);
    }
  });

  testWidgets('연결하기 전에는 건수를 지어내지 않고 준비 중이라고 한다', (t) async {
    await open(t, () async => file([]));
    expect(word('준비 중이에요. 광주와 전국의 혜택을 모을게요.'), findsOneWidget);
    expect(find.byWidgetPredicate((w) => w is Words && RegExp(r'더 살펴볼 혜택 \d').hasMatch(w.data)), findsNothing);
    expect(find.descendant(of: card, matching: find.byType(LineIcon)), findsNothing); // 화살표가 없으면 바로 이동
    await tapOn(t, card);
    expect(find.byType(BenefitsPage), findsOneWidget);
    expect(word('정부24에서 찾아보기'), findsOneWidget);
  });

  testWidgets('목록에서 맞은 조건을 눌러 골라 본다', (t) async {
    await open(t, () async => file([
          for (var i = 0; i < 3; i++) item('우리 구 $i', {'gu': '북구'}),
          for (var i = 0; i < 4; i++) item('시 $i', {'local': 1}),
          for (var i = 0; i < 5; i++) item('청년 $i', {'min': 19, 'max': 34}),
          item('출산', {'min': 18, 'max': 44}),
        ]));
    await tapOn(t, card);
    await tapOn(t, card);
    for (final name in ['모두 13', '광주 7', '북구 3', '청년 5']) {
      expect(word(name), findsOneWidget, reason: name); // 만 44세까지인 출산 지원은 "청년"에 넣지 않음
    }
    await tapOn(t, word('북구 3'));
    expect((word('광주 3건').evaluate().length, wordHas('전국 ').evaluate().length), (1, 0));
    await tapOn(t, word('모두 13'));
    expect(word('광주 7건'), findsOneWidget);
  });

  testWidgets('연결하면 건수가 나오고, 설명을 본 뒤 한 번 더 누르면 목록이 나온다', (t) async {
    final state = await open(t, () async => file([for (var i = 0; i < 25; i++) item('g$i', {'local': 1, 'by': '광주광역시'}), for (var i = 0; i < 60; i++) item('n$i', {'min': 19, 'max': 39})]));
    expect(word('더 살펴볼 혜택 85건'), findsOneWidget);
    expect(word('광주 25 · 전국 60 · 맞은 조건 표시'), findsOneWidget);
    await tapOn(t, card);
    expect((find.byType(BenefitsPage).evaluate().length, word('자격을 확정한 것은 아니에요').evaluate().length), (0, 1));
    await tapOn(t, card);
    expect(find.byType(BenefitsPage), findsOneWidget);
    expect(word('5건 더 보기'), findsOneWidget); // 광주 25건 가운데 20건
    await t.enterText(find.byType(TextField), 'n59');
    await t.pumpAndSettle();
    expect((word('혜택 n59').evaluate().length, wordHas('광주 25건').evaluate().length), (1, 0));
    expect(word('맞은 조건: 나이'), findsOneWidget);
    expect(state.result!.now.length, 6); // 사람이 확인한 지원의 건수에는 넣지 않음
    expect(wordHas('받을 수 있'), findsNothing);
  });

  testWidgets('받지 못하면 알려주고, 누르면 다시 찾는다', (t) async {
    var times = 0;
    await open(t, () async => times++ == 0 ? null : file([item('a')]));
    expect(word('지금은 불러오지 못했어요. 누르면 다시 찾아요.'), findsOneWidget);
    await tapOn(t, card);
    expect(word('더 살펴볼 혜택 1건'), findsOneWidget);
  });
}
