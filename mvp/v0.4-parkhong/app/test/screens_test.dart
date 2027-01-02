// 좁은 폰, 큰 글자, 태블릿에서 모든 화면을 열어 글이 넘치는 곳이 없는지 봅니다.
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/review.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/alarm_page.dart';
import 'package:gwangcle/ui/detail/compare_page.dart';
import 'package:gwangcle/ui/detail/field_page.dart';
import 'package:gwangcle/ui/detail/item_page.dart';
import 'package:gwangcle/ui/detail/my_page.dart';
import 'package:gwangcle/ui/detail/news_page.dart';
import 'package:gwangcle/ui/detail/plan_item_page.dart';
import 'package:gwangcle/ui/detail/plan_page.dart';
import 'package:gwangcle/ui/home/tile_grid.dart';
import 'package:gwangcle/ui/more/more_popup.dart';
import 'package:gwangcle/ui/review/pick_page.dart';
import 'package:gwangcle/ui/review/review_page.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/setup/summary_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

/// 65세가 넘어 글자가 커지는 사람.
Answers elder() => Answers(age: 70, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '남구', Q.job: 'none', Q.now: 'rest'});

/// 모든 분야가 함께 나오는 사람.
Answers busy() => Answers(age: 34, parentAge: 80, kidYear: 2026, kidMonth: 12, family: ['parent', 'kid', 'preg'], pick: {
      Q.sex: 'f', Q.live: 'yes', Q.since: '2', Q.gu: '광산구', Q.job: 'self', Q.shopSame: 'yes', Q.parentSame: 'no', Q.parentGu: '동구', Q.nth: '3', Q.who: '두 분', //
    });

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  const screens = [(Size(280, 653), 1.0), (Size(673, 841), 1.0), (Size(780, 360), 1.0), (Size(844, 390), 1.5), (Size(320, 568), 1.0), (Size(320, 568), 2.0), (Size(360, 740), 1.3), (Size(390, 844), 1.0), (Size(844, 390), 1.0), (Size(820, 1180), 1.0)];
  final people = {'지수': examples[0].$2, '유진': examples[1].$2, '현우': examples[2].$2, '70세': elder, '모두': busy};

  for (final (size, text) in screens) {
    final name = '${size.width.toInt()}×${size.height.toInt()} 글자 $text배';

    testWidgets('$name: 메인화면', (t) async {
      setScreen(t, size, text: text);
      for (final MapEntry(key: who, value: make) in people.entries) {
        final (:state, opened: _) = appState(catalog);
        await pumpMain(t, state, make());
        expect(t.takeException(), isNull, reason: '$who 타일');
        for (final key in [if (state.todayPick != null) 'today', if (state.result!.ending.isNotEmpty) 'due', for (final x in state.result!.rank) x.field]) {
          await tapOn(t, tile(key)); // 설명, 펼치기, 이동
          expect(t.takeException(), isNull, reason: '$who $key');
          if (find.byType(TileGrid).evaluate().isEmpty) {
            await t.tap(word('뒤로'));
            await t.pumpAndSettle();
          }
        }
        state.setPicked([for (final p in state.review!.first) p.item.id]);
        await t.pumpAndSettle();
        expect(t.takeException(), isNull, reason: '$who 내 계획 타일');
        await tapOn(t, tile('plan'));
        expect(t.takeException(), isNull, reason: '$who 내 계획 뒷면');
        if (find.byType(TileGrid).evaluate().isEmpty) {
          await t.tap(word('뒤로'));
          await t.pumpAndSettle();
        }
        state.setListView(true);
        await t.pumpAndSettle();
        await t.drag(find.byType(CustomScrollView), const Offset(0, -6000));
        await t.pumpAndSettle();
        expect(t.takeException(), isNull, reason: '$who 리스트');
        await t.pumpWidget(const SizedBox());
      }
    });

    testWidgets('$name: 몇 가지 더', (t) async {
      setScreen(t, size, text: text);
      for (final MapEntry(key: who, value: make) in people.entries) {
        final (:state, opened: _) = appState(catalog);
        state
          ..answers = make()
          ..apply();
        final questions = state.moreQuestions;
        if (questions.isEmpty) continue;
        await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: ValueKey(who), theme: appTheme(), home: const Scaffold(body: MorePopup()))));
        await t.pumpAndSettle();
        await tapOn(t, word('이어서 답하기'));
        for (final q in questions) {
          expect(t.takeException(), isNull, reason: '$who ${q.key}');
          await tapOn(t, word(q.options.first.$2));
          if (q.many) await tapOn(t, word('다음'));
          await t.pump(MorePopup.pause);
          await t.pumpAndSettle();
        }
        expect(word('답한 내용으로 본 결과'), findsOneWidget, reason: who);
        expect(t.takeException(), isNull, reason: '$who 결과');
      }
    });

    testWidgets('$name: 조건 고르기와 안쪽 화면', (t) async {
      setScreen(t, size, text: text);
      for (final MapEntry(key: who, value: make) in people.entries) {
        final (:state, opened: _) = appState(catalog);
        state
          ..answers = make()
          ..apply();
        final r = state.result!;
        // 여러 단계와 질문이 섞인 모습
        final some = [for (final x in r.supports) if (x.open) x].take(9).toList(), before = r.today.subtract(const Duration(days: 40));
        for (final (i, x) in some.indexed) {
          state.restore(x, Progress(Stage.values[i % Stage.values.length], since: before, on: i.isEven ? r.today : null));
        }
        final pages = <String, Widget>{
          for (final s in SetupStep.values) if (!const [SetupStep.work, SetupStep.shop, SetupStep.house, SetupStep.parent].contains(s) || s.offered(state.answers)) s.name: SetupPage(s),
          'summary': const SummaryPage(),
          'my': const MyPage(),
          'review': const ReviewPage(),
          'pick': const PickPage(),
          'plan': const PlanPage(),
          for (final x in some) 'plan ${x.id}': PlanItemPage(x.id),
          for (final (a, b) in conflictsIn(r.supports)) 'compare ${a.id} ${b.id}': ComparePage(a.id, b.id),
          'alarm': const AlarmPage(),
          'news': const NewsPage(),
          if (r.ending.isNotEmpty) 'ending': const EndingPage(),
          for (final f in [...supportFields, 'culture', 'closed']) f: FieldPage(f),
          for (final x in [...r.supports, ...r.culture].take(size.width == 390 ? 99 : 12)) x.id: ItemPage(x.id),
        };
        for (final MapEntry(:key, value: page) in pages.entries) {
          await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: ValueKey('$who$key'), theme: appTheme(), home: page)));
          await t.pump(const Duration(milliseconds: 400));
          expect(t.takeException(), isNull, reason: '$who $key');
          final list = find.byType(Scrollable).hitTestable();
          if (list.evaluate().isNotEmpty) {
            await t.drag(list.first, const Offset(0, -3000), warnIfMissed: false);
            await t.pump(const Duration(milliseconds: 400));
            expect(t.takeException(), isNull, reason: '$who $key 아래쪽');
          }
        }
        await t.pumpWidget(AppScope(state: appState(catalog, askAi: (_) async => null).state..answers = make()..apply(), child: const MaterialApp(home: ReviewPage())));
        expect(t.takeException(), isNull, reason: '$who AI에게 물어보기');
        await t.pumpWidget(const SizedBox());
      }
    });
  }
}
