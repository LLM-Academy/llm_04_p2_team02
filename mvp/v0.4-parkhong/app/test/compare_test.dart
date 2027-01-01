import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/review.dart';
import 'package:gwangcle/domain/support.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/compare_page.dart';
import 'package:gwangcle/ui/detail/item_page.dart';
import 'package:gwangcle/ui/detail/plan_page.dart';
import 'package:gwangcle/ui/review/pick_page.dart';
import 'package:gwangcle/ui/review/review_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  // 28세, 북구, 구직 중: 겹치는 짝 가운데 1과 2, 21과 24, 24와 25가 목록에 있습니다.
  AppState seeker() => appState(catalog, today: DateTime(2026, 12, 31)).state
    ..answers = Answers(age: 28, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'none', Q.now: 'seek'})
    ..apply();

  Future<void> open(WidgetTester t, AppState state, Widget page) async {
    setScreen(t, const Size(390, 2600));
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: UniqueKey(), theme: appTheme(), home: page)));
    await t.pumpAndSettle();
  }

  test('겹치는 짝은 팀 표에 적힌 네 쌍뿐이다', () {
    final list = jsonDecode(File('assets/data/youth.json').readAsStringSync()) as List;
    final pairs = {for (final s in list.cast<Map>()) if (s['conflict'] != null) ([s['id'] as int, s['conflict'] as int]..sort()).join('-')};
    // data/list.csv의 "함께 받을 수 없는 번호" (2026-12-31에 대 봄). 238-241은 아래에서 봅니다.
    expect(pairs, {'1-2', '13-18', '21-24', '24-25'});
  });

  test('다문화 방문교육과 언어발달지원도 함께 받을 수 없다', () {
    // 팀 표 238번과 241번. 앱에서는 902번과 903번입니다.
    final list = jsonDecode(File('assets/data/extra.json').readAsStringSync()) as List;
    expect({for (final s in list.cast<Map>()) if (s['conflict'] != null) '${s['id']}-${s['conflict']}'}, {'902-903', '903-902'});
    final state = seeker()..answers.extra.add('multi');
    state.apply();
    expect(clashesToTell(state.result!).map((p) => '${p.$1.id} ${p.$2.id}'), contains('x902 x903'));
  });

  testWidgets('상세 화면의 안내에서 비교 화면으로 간다', (t) async {
    await open(t, seeker(), const ItemPage('a21'));
    expect(word('같이 못 받아요'), findsOneWidget);
    expect(word('광주청년 구직활동수당 (지금은 접수가 끝났어요)'), findsOneWidget);
    await tapOn(t, word('둘을 나란히 비교하기'));
    expect(find.byType(ComparePage), findsOneWidget);
    for (final title in ['받는 것', '조건', '신청 시기']) {
      expect(word(title), findsOneWidget, reason: title);
    }
    expect(word('지금은 취업지원제도만 접수하고 있어요.'), findsOneWidget);
    // 지금 접수하는 것이 왼쪽이고, 두 지원의 내용이 모두 나온다.
    expect(t.getCenter(word('국민취업지원제도').first).dx, lessThan(t.getCenter(word('광주청년 구직활동수당').first).dx));
    expect(word('월 50만 원씩 6개월'), findsOneWidget);
    expect(wordHas('2/24~3/3'), findsOneWidget);
    expect(find.textContaining(RegExp('받을 수 있어요|대상이에요|추천')), findsNothing);
    // 이름을 누르면 그 지원으로 간다.
    await tapOn(t, word('광주청년 구직활동수당').first);
    expect(find.byType(ItemPage), findsOneWidget);
  });

  testWidgets('겹치는 것이 둘이면 하나씩 비교한다', (t) async {
    await open(t, seeker(), const ItemPage('a24'));
    expect(word('취업지원제도와 비교하기'), findsOneWidget);
    await tapOn(t, word('광주청년 일경험드림과 비교하기'));
    expect(word('지금은 둘 다 접수하고 있지 않아요. 다음에 열릴 때 하나를 고르세요.'), findsOneWidget);
  });

  testWidgets('겹치지 않는 지원에는 안내가 없다', (t) async {
    await open(t, seeker(), const ItemPage('a20'));
    expect(find.byType(ClashBox), findsNothing);
  });

  testWidgets('확인할 것이 많으면 세 가지만 보이고, 누르면 모두 나온다', (t) async {
    final state = seeker(), loan = state.result!.find('a2');
    expect(loan.ask.length, greaterThan(3));
    await open(t, state, const ComparePage('a1', 'a2'));
    expect(word('그 밖에 ${loan.ask.length - 3}가지'), findsOneWidget);
    expect(wordHas('보증금의 5% 이상을 냈나요'), findsNothing);
    await tapOn(t, word('확인할 것 모두 보기'));
    expect(wordHas('보증금의 5% 이상을 냈나요'), findsOneWidget);
    expect(word('확인할 것 줄여서 보기'), findsOneWidget);
    expect(word(Loan.repay.long), findsOneWidget);
  });

  testWidgets('공고가 중복을 막는다고 적은 문장이 있으면 함께 보여 준다', (t) async {
    final state = appState(catalog, today: DateTime(2026, 12, 31)).state
      ..answers = Answers(age: 28, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'work', Q.workSame: 'yes'})
      ..apply();
    await open(t, state, const ComparePage('a13', 'a18'));
    expect(word('중복참여 불가 사업: 청년내일채움공제, 청년재직자내일채움공제, 청년13통장 등'), findsOneWidget);
  });

  testWidgets('추천 결과, 지원 고르기, 내 계획에서도 비교 화면으로 간다', (t) async {
    final state = seeker();
    expect(clashesToTell(state.result!).map((p) => '${p.$1.id} ${p.$2.id}'), ['a21 a24']);
    await open(t, state, const ReviewPage());
    await tapOn(t, word('둘을 나란히 비교하기'));
    expect(find.byType(ComparePage), findsOneWidget);

    for (final id in ['a21', 'a24']) {
      state.restore(state.result!.find(id), Progress(Stage.picked, since: DateTime(2026, 12, 30)));
    }
    await open(t, state, const PlanPage());
    expect(word('함께 받을 수 없어요'), findsOneWidget);
    await tapOn(t, word('둘을 나란히 비교하기'));
    expect(find.byType(ComparePage), findsOneWidget);

    await open(t, state, const PickPage(fixing: true));
    await tapOn(t, wordHas('함께 받을 수 없어요'));
    expect(find.byType(ComparePage), findsOneWidget);
  });

  testWidgets('넓은 화면과 폰에서는 나란히, 좁은 화면과 큰 글자에서는 위아래로 놓는다', (t) async {
    for (final (size, text, beside) in [(const Size(360, 2600), 1.0, true), (const Size(820, 2600), 1.0, true), (const Size(320, 2600), 1.0, false), (const Size(390, 3600), 1.4, false)]) {
      final state = seeker();
      setScreen(t, size, text: text);
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: UniqueKey(), theme: appTheme(), home: const ComparePage('a21', 'a24'))));
      await t.pumpAndSettle();
      final a = t.getTopLeft(word('국민취업지원제도').first), b = t.getTopLeft(word('광주청년 구직활동수당').first);
      expect((a.dy - b.dy).abs() < 1, beside, reason: '$size $text');
    }
  });

  testWidgets('목록에서 빠진 지원이면 비교할 수 없다고 알린다', (t) async {
    await open(t, seeker(), const ComparePage('a21', 'a999'));
    expect(word('지금은 비교할 수 없어요'), findsOneWidget);
  });
}
