// 처음부터 끝까지 눌러 보는 테스트.
import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/domain/tile_layout.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/alarm_page.dart';
import 'package:gwangcle/ui/detail/field_page.dart';
import 'package:gwangcle/ui/detail/item_page.dart';
import 'package:gwangcle/ui/detail/my_page.dart';
import 'package:gwangcle/ui/detail/news_page.dart';
import 'package:gwangcle/ui/detail/plan_item_page.dart';
import 'package:gwangcle/ui/detail/plan_page.dart';
import 'package:gwangcle/ui/broken.dart';
import 'package:gwangcle/ui/common.dart';
import 'package:gwangcle/ui/home/list_view.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/home/tile_grid.dart';
import 'package:gwangcle/ui/home/tiles.dart';
import 'package:gwangcle/ui/review/pick_page.dart';
import 'package:gwangcle/ui/review/review_page.dart';
import 'package:gwangcle/ui/setup/controls.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/setup/summary_page.dart';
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

  Future<void> next(WidgetTester t, [String text = '다음']) async {
    await t.tap(word(text));
    await t.pumpAndSettle();
  }

  testWidgets('조건을 하나씩 골라 메인화면까지 간다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, :opened) = appState(catalog);
    await pumpApp(t, state);
    await next(t, '시작하기');

    // 안 고르고 넘어가면 무엇이 빠졌는지 알려줌
    await next(t);
    expect(word('아직 안 고른 항목: 나이'), findsOneWidget);
    await t.enterText(find.byType(TextField), '39');
    await t.pumpAndSettle();
    expect(wordHas('39세도 되는지 애매한'), findsOneWidget);
    await next(t);
    await next(t);
    expect(word('아직 안 고른 항목: 성별'), findsOneWidget); // 나이와 성별은 화면이 따로
    await tapOn(t, word('비공개'));
    await next(t);

    await tapOn(t, word('광주에 살아요'));
    await next(t);
    await t.tap(find.byKey(const ValueKey('gu-북구')));
    await t.pumpAndSettle();
    await next(t, '북구로 고르기');

    await tapOn(t, word('지금은 일하지 않아요'));
    await tapOn(t, word('구직 중'));
    await next(t);

    await tapOn(t, word('부모님을 모셔요'));
    await next(t);
    expect(word('아직 안 고른 항목: 부모님이 사는 곳'), findsOneWidget);
    await tapOn(t, word('나와 같은 집'));
    await next(t);
    expect(word('함께 사는 가족을\n알려 주세요'), findsOneWidget);
    expect(word('부모님과 따로 사나요?'), findsNothing); // 부모님을 모신다고 했으므로 다시 묻지 않음
    await next(t, '건너뛰기');
    expect(word('더 찾아볼\n혜택이 있어요?'), findsOneWidget);
    await next(t, '건너뛰기');
    expect(word('상황별 혜택'), findsNothing); // 고르지 않았으면 메인 질문의 결과만

    expect(wordHas('AI'), findsNothing); // 점수로 정한 순서를 AI라고 적지 않음
    expect(word('부모님을 모셔서'), findsOneWidget);
    await next(t, '추천 혜택 보기');
    await next(t, '나중에 할게요'); // 몇 가지 더
    expect(word('알려주신 내용을 보고 골랐어요.'), findsOneWidget);
    expect(wordHas('AI'), findsNothing); // AI를 연결하지 않았으면 AI라고 적지 않음
    expect(word('고르지 않고 메인화면 보기'), findsNothing);
    await next(t, '지원 고르기');
    expect(state.active, isEmpty); // 미리 담아 두지 않음
    await next(t, '메인화면 보기');
    expect(tile('plan'), findsNothing);
    expect(tile('today'), findsOneWidget); // 진행 중인 것이 없으면 오늘의 추천
    expect(word(appName), findsOneWidget);
    expect(word('39세 · 북구 · 구직 중 · 부모님'), findsOneWidget);
    expect(tile('senior'), findsOneWidget);
    expect(state.result!.rank.first.field, 'senior');

    // 채팅에는 고른 조건을 넘기지 않음
    await tapOn(t, tile('chat'));
    expect(opened, ['https://llm04p2team02-hong-eight.vercel.app/']);
  });

  testWidgets('뒤로 갔다 와도 고른 답이 남아 있다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    await pumpApp(t, state);
    await next(t, '시작하기');
    await t.tap(find.bySemanticsLabel('한 살 늘리기'));
    await t.pumpAndSettle();
    expect(state.answers.age, 27);
    await next(t);
    await tapOn(t, word('여성'));
    await next(t);
    for (var i = 0; i < 2; i++) {
      await t.tap(word('이전'));
      await t.pumpAndSettle();
    }
    expect(find.widgetWithText(AgeStepper, '27'), findsOneWidget);
    expect(state.answers[Q.sex], 'f');
  });

  testWidgets('시연용 주소에서 조건을 처음부터 직접 고를 수도 있다', (t) async {
    setScreen(t, const Size(390, 844));
    final store = MemoryStore();
    final (:state, opened: _) = appState(catalog, demo: true, today: DateTime(2026, 12, 30));
    await pumpApp(t, state);
    expect(word('2026년 12월 30일로 고정한 화면이에요.'), findsOneWidget);
    // 예시 인물을 골랐다가 돌아와도 남지 않음
    await tapOn(t, wordHas('현우'));
    await t.binding.handlePopRoute();
    await t.pumpAndSettle();
    await tapOn(t, word('처음부터 직접 고르기'));
    expect((word(appName).evaluate().length, state.answers.age, state.result), (1, null, null)); // 실제 앱과 같은 시작 화면
    await next(t, '시작하기');
    await t.enterText(find.byType(TextField), '24');
    await next(t);
    await tapOn(t, word('비공개'));
    await next(t);
    expect(state.answers.age, 24);
    expect(store.text, isNull);
  });

  testWidgets('시연용 주소: 예시 인물 → 큰 타일 → 뒷면 → 분야 → 지원 담기 → 공식 안내', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, :opened) = appState(catalog, demo: true);
    await pumpApp(t, state);
    expect(word('모두 가상 인물이에요. 여기서 고른 내용은 저장하지 않아요.'), findsOneWidget);
    await tapOn(t, wordHas('현우, 39세'));
    await next(t, '추천 혜택 보기');
    await next(t, '나중에 할게요'); // 몇 가지 더
    await next(t, '지원 고르기');
    await next(t, '메인화면 보기');
    expect(state.result!.now.length, 37);

    await tapOn(t, tile('senior')); // 한 번 누르면 설명
    expect(word('29건 모두 보기'), findsOneWidget);
    await tapOn(t, tile('senior')); // 한 번 더 누르면 분야 화면으로
    expect(word('어머니를 모셔서'), findsWidgets);
    expect(word('돌봄'), findsOneWidget);

    final first = state.result!.inField('senior').firstWhere((x) => x.group == '돌봄' && !x.elsewhere);
    await tapOn(t, wordHas(first.name).first);
    expect(wordHas('72세 어머니를 위한 지원이에요.'), findsOneWidget);
    // 큰 버튼은 하나: 담기 전에는 담기, 담은 뒤에는 공식 안내
    expect(find.byType(BigButton), findsOneWidget);
    await tapOn(t, word('내 계획에 담기'));
    expect(state.isPicked(first), isTrue);
    expect(find.byType(BigButton), findsOneWidget);
    await tapOn(t, wordHas('안내 보기').last);
    expect(opened.single, startsWith('http'));
  });

  testWidgets('점검 → 지원 고르기 → 내 화면 → 내 계획에서 하나씩 마친다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, :opened) = appState(catalog);
    state
      ..answers = examples[0].$2()
      ..apply();
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(locale: const Locale('ko'), supportedLocales: const [Locale('ko')], localizationsDelegates: GlobalMaterialLocalizations.delegates, home: const ReviewPage())));
    await t.pumpAndSettle();
    expect(word('먼저 볼 지원'), findsOneWidget);
    expect(word('조심할 것'), findsOneWidget);
    await next(t, '지원 고르기');
    expect(word('메인화면 보기'), findsOneWidget); // 아무것도 안 골랐을 때
    final picks = [state.review!.first[0].item, state.review!.first[2].item];
    for (final x in picks) {
      await tapOn(t, word(x.name));
    }
    await next(t, '2건으로 내 화면 만들기');

    // 가장 큰 타일이 내 계획이고, 다음 할 일을 보여줌
    expect(word('다음 할 일 · D-1'), findsOneWidget);
    // 진행 중인 지원이 아이콘 한 칸씩 보임
    expect(iconsIn('plan'), containsAll([for (final (x, _) in state.active) x.icon]));
    await tapOn(t, tile('plan'));
    await tapOn(t, tile('plan'));
    expect(word('진행 중인 지원 2건'), findsOneWidget);
    expect(find.byType(BigButton), findsNothing); // 내 계획은 목록만

    // 지원을 누르면 다음 할 일 하나: 신청 시작하기 → 신청했어요 → 결과가 나왔어요 → 받았어요
    final x = state.active.first.$1;
    await tapOn(t, find.byKey(ValueKey('plan-${x.id}')));
    Future<void> press(String text) async {
      expect(t.widget<BigButton>(find.byType(BigButton)).text, text); // 큰 버튼은 늘 하나
      await tapOn(t, find.byType(BigButton));
    }

    await tapOn(t, word('확인했어요'));
    expect(state.progressOf(x)!.asked, isTrue);
    await press('신청 시작하기');
    expect(opened.single, x.url);
    expect(state.progressOf(x)!.stage, Stage.applying);
    await press('신청했어요');
    // 날짜를 묻지 않고 바로 바뀌고, 날짜는 아는 사람만 넣음
    expect(find.byType(AlertDialog), findsNothing);
    expect((state.progressOf(x)!.stage, state.progressOf(x)!.on), (Stage.waiting, null));
    expect(word('결과는 신청한 곳에서 알려줘요. 1월 12일에 결과가 나왔는지 물어볼게요. 나오는 날을 알면 넣어 주세요.'), findsOneWidget);
    await tapOn(t, word('결과가 나오는 날'));
    await t.tap(find.text('취소'));
    await t.pumpAndSettle();
    expect((state.progressOf(x)!.stage, state.progressOf(x)!.on), (Stage.waiting, null)); // 취소해도 고른 단계는 그대로
    await tapOn(t, word('결과가 나오는 날'));
    await t.tap(find.text('31'));
    await t.tap(find.text('확인'));
    await t.pumpAndSettle();
    expect((state.progressOf(x)!.stage, state.progressOf(x)!.on), (Stage.waiting, DateTime(2026, 12, 31)));
    await t.drag(find.byType(ListView).last, const Offset(0, 900)); // 맨 위로
    await t.pumpAndSettle();
    expect(word('결과 기다리는 중 · 결과 발표 12월 31일 · D-2'), findsOneWidget);
    await press('결과가 나왔어요');
    await tapOn(t, find.descendant(of: find.byType(AlertDialog), matching: word('선정됐어요')));
    expect((state.progressOf(x)!.stage, state.progressOf(x)!.on), (Stage.selected, null));
    expect(word('기한을 알면 넣어 주세요. 그 전에 알려드려요. 모르면 1월 1일에 물어볼게요.'), findsOneWidget);
    await press('혜택을 받았어요');
    expect(state.isGot(x), isTrue);
    expect(find.byType(BigButton), findsNothing); // 다 마쳤음
    await t.tap(word('뒤로'));
    await t.pumpAndSettle();
    expect(word('받은 지원 1건'), findsOneWidget);

    // 그만두면 빠지고, 되돌릴 수 있음
    final other = state.active.single.$1;
    await tapOn(t, find.byKey(ValueKey('plan-${other.id}')));
    await tapOn(t, word('그만하고 싶어요'));
    expect(state.active, isEmpty);
    expect(word('지원 담기'), findsOneWidget); // 비었을 때만 버튼 하나
    await t.tap(find.text('되돌리기'));
    await t.pumpAndSettle();
    expect(state.isPicked(other), isTrue);
    await t.tap(word('뒤로'));
    await t.pumpAndSettle();
    expect(word('2건 중 1건 받았어요'), findsOneWidget);
  });

  testWidgets('"어디까지 했나요?"에서 고르면 바로 바뀌고, 넣은 날짜는 바꾸거나 지울 수 있다', (t) async {
    setScreen(t, const Size(390, 1600));
    final (:state, opened: _) = appState(catalog);
    state
      ..answers = examples[1].$2()
      ..apply();
    final x = state.result!.find('b1'); // 부모급여: 발표하는 날이 따로 없음
    state.move(x, Stage.picked);
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: PlanItemPage('b1'))));
    await t.pumpAndSettle();
    for (final (text, stage) in [('신청하고 결과를 기다려요', Stage.waiting), ('선정됐어요', Stage.selected), ('신청하고 결과를 기다려요', Stage.waiting)]) {
      await tapOn(t, word(text));
      expect(find.byType(AlertDialog), findsNothing, reason: text);
      expect(state.progressOf(x)!.stage, stage, reason: text);
    }
    state.setDate(x, DateTime(2027, 1, 20));
    await t.pumpAndSettle();
    expect(wordHas('알면 넣어 주세요'), findsNothing); // 이미 넣었음
    await tapOn(t, word('결과가 나오는 날'));
    expect(word('1월 20일로 넣어 두었어요.'), findsOneWidget);
    await t.tapAt(const Offset(5, 5)); // 그냥 닫으면 그대로
    await t.pumpAndSettle();
    expect(state.progressOf(x)!.on, DateTime(2027, 1, 20));
    await tapOn(t, word('결과가 나오는 날'));
    await tapOn(t, word('날짜 지우기'));
    expect((state.progressOf(x)!.stage, state.progressOf(x)!.on), (Stage.waiting, null));
  });

  testWidgets('"담았어요" 같은 알림은 되돌리기가 있어도 6초 뒤에 저절로 사라진다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    state
      ..answers = examples[1].$2()
      ..apply();
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: ItemPage('b1'))));
    await t.pumpAndSettle();
    Future<void> gone(String text) async {
      expect(word(text), findsOneWidget);
      expect(find.text('되돌리기'), findsOneWidget);
      Future<void> wait(int tenths) async {
        for (var i = 0; i < tenths; i++) {
          await t.pump(const Duration(milliseconds: 100));
        }
      }

      await wait(48);
      expect(word(text), findsOneWidget, reason: '5초까지는 읽을 수 있음');
      await wait(20);
      expect(word(text), findsNothing);
    }

    await t.tap(find.byType(BigButton));
    await t.pump(const Duration(milliseconds: 400));
    await gone('내 계획에 담았어요.');
    await tapOn(t, word('내 계획에 담았어요'));
    await t.ensureVisible(word('신청하는 중이에요'));
    await t.pumpAndSettle();
    await t.tap(word('신청하는 중이에요'));
    await t.pump(const Duration(milliseconds: 400));
    await gone('신청 중으로 바꿨어요.');
  });

  testWidgets('신청 칸을 누르면 공식 안내가 열리고, 받는 것과 같은 말인 공고 문장은 나오지 않는다', (t) async {
    setScreen(t, const Size(390, 1800));
    final (:state, :opened) = appState(catalog);
    state
      ..answers = examples[0].$2()
      ..apply();
    Future<void> show(String id) async {
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: ValueKey(id), home: ItemPage(id))));
      await t.pumpAndSettle();
    }

    await show('a6'); // 보증료 지원: 공고 문장이 "받는 것"과 같은 말
    expect(word('공고에 적힌 문장'), findsNothing);
    await tapOn(t, word('신청 안내 열기'));
    expect(opened, [state.result!.find('a6').url]);
    await show('a3'); // 전월세 상담소: 공고 문장이 다른 말이라 근거로 보여 줌
    expect(word('공고에 적힌 문장'), findsOneWidget);
  });

  testWidgets('단계를 잘못 누르면 되돌릴 수 있다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    state
      ..answers = examples[2].$2()
      ..apply();
    final x = state.result!.find('a20'), before = Progress(Stage.waiting, since: DateTime(2026, 12, 28), on: DateTime(2027, 1, 20));
    state.restore(x, before);
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: PlanItemPage('a20'))));
    await t.pumpAndSettle();
    await tapOn(t, word('안 됐어요'));
    expect(state.progressOf(x)!.stage, Stage.later);
    expect(word('다음에 알려드릴 지원으로 옮겼어요.'), findsOneWidget);
    await t.tap(find.text('되돌리기'));
    await t.pumpAndSettle();
    expect(state.progressOf(x)!.toJson(), before.toJson()); // 날짜까지 그대로
  });

  testWidgets('목록에서 빠진 지원도 무엇이었는지 보이고, 앱을 껐다 켜도 남는다', (t) async {
    setScreen(t, const Size(390, 844));
    final store = MemoryStore();
    AppState open(int month) => appState(catalog, today: DateTime(2027, month, 10), store: store).state;
    final first = open(2)
      ..answers = examples[1].$2()
      ..apply();
    first.move(first.result!.find('b6'), Stage.waiting, on: DateTime(2027, 3, 20));

    final state = open(3); // 3월부터 목록에서 빠짐
    expect(state.active, isEmpty);
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: PlanPage())));
    await t.pumpAndSettle();
    expect(word('지금 목록에 없는 지원 1건'), findsOneWidget);
    await tapOn(t, word('고용보험 미적용자 출산급여'));
    expect(word('결과 기다리는 중 · 결과 발표 3월 20일'), findsOneWidget);

    await tapOn(t, word('내 계획에서 빼기'));
    expect(word('고용보험 미적용자 출산급여'), findsNothing);
    expect(open(3).hidden, isEmpty);
    await t.tap(find.text('되돌리기'));
    await t.pumpAndSettle();
    expect(word('고용보험 미적용자 출산급여'), findsOneWidget);
    expect(open(3).hidden.single.name, '고용보험 미적용자 출산급여');
    expect(open(2).active.single.$1.id, 'b6'); // 조건이나 날짜가 맞으면 다시 나옴
  });

  testWidgets('깜빡한 신청을 다시 열면 물어보고, 답하면 사라진다', (t) async {
    setScreen(t, const Size(390, 844));
    var day = demoDay;
    final store = MemoryStore();
    AppState open() => appState(catalog, clock: () => day, store: store).state;
    final first = open()
      ..answers = examples[2].$2()
      ..apply();
    final x = first.result!.find('a20');
    first.move(x, Stage.applying);

    // 앱을 껐다가 3일 뒤에 다시 켬
    day = DateTime(2027, 1, 1);
    final state = open();
    await pumpApp(t, state);
    expect(word('오늘 확인할 것 1건'), findsOneWidget); // 조건을 다시 묻지 않고 바로 메인화면
    await tapOn(t, tile('plan'));
    if (word('내 계획').hitTestable().evaluate().isEmpty || word('신청하던 지원이에요. 끝내셨나요?').evaluate().isEmpty) await tapOn(t, tile('plan'));
    expect(word('신청하던 지원이에요. 끝내셨나요?'), findsOneWidget);
    await tapOn(t, find.byKey(const ValueKey('plan-a20')));
    expect(word('신청하던 지원이에요. 끝내셨나요?'), findsOneWidget);
    expect(t.widget<BigButton>(find.byType(BigButton)).text, '신청했어요');
    await tapOn(t, word('신청하는 중이에요')); // 그대로면 지금 단계를 다시 누름
    expect(word('신청하던 지원이에요. 끝내셨나요?'), findsNothing);
    expect(state.questions, isEmpty);
    expect(state.isPicked(x), isTrue);
  });

  testWidgets('알림을 켜고 시간을 확인하고, 모두 지우면 처음으로 돌아간다', (t) async {
    setScreen(t, const Size(390, 844));
    final store = MemoryStore(), alarms = FakeAlarms();
    final (:state, opened: _) = appState(catalog, store: store, alarms: alarms);
    state
      ..answers = examples[2].$2()
      ..apply();
    await pumpApp(t, state);
    await tapOn(t, profile);
    await tapOn(t, find.bySemanticsLabel('알림 바꾸기'));
    expect(word('오전 9시'), findsOneWidget);
    await tapOn(t, find.byType(Switch));
    expect(state.alarm.on, isTrue);
    expect(alarms.messages.length, 14);
    expect((alarms.hour, alarms.minute), (9, 0));
    await t.scrollUntilVisible(word('지금 한 번 보내 보기'), 400, scrollable: find.byType(Scrollable).last);
    await tapOn(t, word('지금 한 번 보내 보기'));
    expect(alarms.shown.length, 1);

    await t.tap(word('뒤로'));
    await t.pumpAndSettle();
    await t.scrollUntilVisible(word('저장한 내용 모두 지우기'), 400, scrollable: find.byType(Scrollable).last);
    await tapOn(t, word('저장한 내용 모두 지우기'));
    await tapOn(t, word('모두 지우기'));
    expect(word('시작하기'), findsOneWidget);
    expect(store.text, isNull);
    expect(alarms.messages, isEmpty);
    await next(t, '시작하기');
    expect(state.answers.age, isNull);
  });

  testWidgets('폰에서 알림을 허락하지 않으면 켜지지 않고, 이유를 알려준다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog, alarms: FakeAlarms(allowed: false));
    state
      ..answers = examples[0].$2()
      ..apply();
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: AlarmPage())));
    await tapOn(t, find.byType(Switch));
    expect(state.alarm.on, isFalse);
    expect(word('폰 설정에서 이 앱의 알림을 허용해 주세요.'), findsOneWidget);
  });

  testWidgets('AI 점검: 먼저 물어보고, 고를 때만 보낸다', (t) async {
    setScreen(t, const Size(390, 844));
    final sent = <Object>[];
    final (:state, opened: _) = appState(catalog, askAi: (q) async {
      sent.add(q);
      return {'first': [{'id': ((q['supports'] as List).last as Map)['id'], 'reason': '이것부터 보면 좋아요.'}]};
    });
    state
      ..answers = examples[0].$2()
      ..apply();
    Future<void> open(String name) async {
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: ValueKey(name), home: const ReviewPage())));
      await t.pumpAndSettle();
    }

    await open('그냥 보기');
    expect(word('보내는 것'), findsOneWidget);
    await next(t, '보내지 않고 그냥 보기');
    expect(sent, isEmpty);
    expect(word('알려주신 내용을 보고 골랐어요.'), findsOneWidget);

    await open('AI');
    await next(t, 'AI에게 물어보기');
    expect(sent.length, 1);
    expect(wordHas('AI가 먼저 볼 지원과 이유를 골랐어요.'), findsOneWidget);
    expect(word('이것부터 보면 좋아요.'), findsOneWidget);
    // AI가 고른 것이 마음에 들지 않으면 되돌리고, 다시 볼 수도 있음
    await next(t, 'AI 없이 고른 순서로 보기');
    expect((word('이것부터 보면 좋아요.').evaluate().length, state.review!.byAi), (0, false));
    expect(word('알려주신 내용을 보고 골랐어요.'), findsOneWidget);
    await next(t, 'AI가 고른 순서로 보기');
    expect(word('이것부터 보면 좋아요.'), findsOneWidget);
    expect(sent.length, 1); // 다시 보내지 않음
    state.apply(); // 조건이 바뀌면 옛 AI 답은 버림
    expect(state.hasAiReview, isFalse);
  });

  testWidgets('AI가 답하지 못하면 규칙 점검이라고 밝힌다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog, askAi: (_) => Completer<Object?>().future);
    state
      ..answers = examples[0].$2()
      ..apply();
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(home: const ReviewPage())));
    await t.tap(word('AI에게 물어보기'));
    await t.pump();
    expect(word('기다리지 않고 보기'), findsOneWidget);
    await t.pump(const Duration(seconds: 16));
    await t.pumpAndSettle();
    expect(word('AI가 답하지 못해서 알려주신 내용을 보고 골랐어요.'), findsOneWidget);
    expect(word('먼저 볼 지원'), findsOneWidget);
  });

  testWidgets('타일 안에 지원의 아이콘이 보인다', (t) async {
    setScreen(t, const Size(390, 844));
    for (final (_, make) in examples) {
      final (:state, opened: _) = appState(catalog);
      await pumpMain(t, state, make());
      final r = state.result!;
      expect(iconsIn('today'), contains(state.todayPick!.item.icon)); // 별이 아니라 그 지원의 그림
      for (final tile in r.plan(6, top: 'today').tiles.where((x) => x.kind == TileKind.field && x.key != 'today' && x.key != 'culture')) {
        final items = r.inField(tile.key);
        // 할 일이 있거나 아주 큰 타일은 분야 그림 하나, 나머지는 지원마다 한 칸 (많으면 세 칸과 +n)
        final single = r.todosOf(tile.key).isNotEmpty || isBig(tile);
        expect(iconsIn(tile.key), single ? contains(infoOf(tile.key).icon) : containsAll([for (final x in items.take(3)) x.icon]), reason: tile.key);
      }
      await t.pumpWidget(const SizedBox());
    }
  });

  testWidgets('리스트와 지원 고르기의 줄마다 아이콘이 보인다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    state.listView = true;
    await pumpMain(t, state, examples[2].$2());
    final first = state.result!.inField('senior').first;
    Finder inRow(Type row) => find.descendant(of: find.ancestor(of: word(first.name), matching: find.byType(row)).first, matching: find.byType(IconTile));
    expect(t.widget<IconTile>(inRow(SupportLine)).icon, first.icon);
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: PickPage())));
    await t.pumpAndSettle();
    expect(t.widgetList<IconTile>(find.byType(IconTile)).map((x) => x.icon), containsAll([for (final p in state.review!.first) p.item.icon]));
  });

  testWidgets('리스트의 "더 보기"는 제목의 건수와 맞고, 대출은 따로 센다', (t) async {
    setScreen(t, const Size(390, 2400));
    final (:state, opened: _) = appState(catalog);
    state
      ..answers = examples[2].$2()
      ..listView = true
      ..apply();
    final total = state.result!.inField('senior').length, loans = state.result!.loansOf('senior').length;
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: MainPage())));
    await t.pumpAndSettle();
    expect(word('$total건'), findsOneWidget);
    await tapOn(t, word('${total - 4}건 · 대출 등 $loans건 더 보기'));
    expect(wordHas('더 보기'), findsNothing);
  });

  // > 는 설명을 본 뒤 한 번 더 눌러 이동, ∨ 는 밑으로 펼침, 표시가 없으면 바로 이동
  for (final (size, text) in const [(Size(390, 844), 1.0), (Size(320, 640), 1.0), (Size(320, 640), 2.0), (Size(820, 1180), 1.0)]) {
    testWidgets('타일의 표시와 동작이 같다: ${size.width.toInt()}, 글자 $text배', (t) async {
      final seen = <TileTap>{};
      for (final example in examples) {
        for (final picked in const [false, true]) {
          setScreen(t, size, text: text);
          final (:state, :opened) = appState(catalog);
          await pumpMain(t, state, example.$2());
          if (picked) {
            state.setPicked([for (final p in state.review!.first) p.item.id]);
            await t.pumpAndSettle();
          }
          final keys = [for (final e in find.descendant(of: find.byType(TileGrid), matching: find.byType(Material)).evaluate()) if (e.widget.key case ValueKey<String>(:final value) when value.startsWith('tile-')) value.substring(5)];
          expect(keys, allOf(containsAll(['chat', picked ? 'plan' : 'today']), isNot(contains('list')), isNot(contains('my'))));
          for (final key in keys) {
            final reason = '${example.$1} $key', icons = iconsIn(key), links = opened.length;
            bool moved() => find.byType(TileGrid).evaluate().isEmpty || opened.length > links;
            await tapOn(t, tile(key));
            if (icons.contains('next')) {
              seen.add(TileTap.peek);
              expect(moved(), isFalse, reason: '$reason: 먼저 설명이 나와야 함');
              expect(find.descendant(of: tile(key), matching: wordHas('보기')), findsWidgets, reason: reason);
              await tapOn(t, tile(key));
              expect(moved(), isTrue, reason: '$reason: 한 번 더 누르면 이동해야 함');
            } else if (icons.contains('down')) {
              seen.add(TileTap.expand);
              expect(moved(), isFalse, reason: reason);
              expect(word('접기'), findsOneWidget, reason: '$reason: 밑으로 펼쳐져야 함');
              await tapOn(t, word('접기'));
            } else {
              seen.add(TileTap.go);
              expect(moved(), isTrue, reason: '$reason: 바로 이동해야 함');
            }
            expect(t.takeException(), isNull, reason: reason);
            if (find.byType(TileGrid).evaluate().isEmpty) {
              if (state.listView) {
                state.setListView(false);
              } else {
                await t.binding.handlePopRoute();
              }
              await t.pumpAndSettle();
            }
          }
          await t.pumpWidget(const SizedBox());
        }
      }
      expect(seen, TileTap.values.toSet());
    });
  }

  testWidgets('작은 타일은 그 자리에서 펼치고, 옆으로 넘기면 리스트로 본다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    await pumpMain(t, state, examples[1].$2());
    expect(t.getTopLeft(word(appName)).dy, lessThan(40)); // 메인화면은 위에서부터
    final small = state.result!.plan(6).tiles.firstWhere((x) => x.kind == TileKind.field && !isBig(x) && canExpand(state, x.key)).key;
    await tapOn(t, tile(small));
    expect(word('접기'), findsOneWidget);
    await tapOn(t, word('접기'));
    expect(word('접기'), findsNothing);

    expect(word('옆으로 넘기면 리스트로 볼 수 있어요'), findsOneWidget);
    await t.fling(find.byType(PageView), const Offset(-250, 0), 1000); // 오른쪽에서 왼쪽으로
    await t.pumpAndSettle();
    expect(state.listView, isTrue);
    expect(word('살펴볼 지원 15건'), findsOneWidget);
    expect(word('맞아 보여요 9 · 확인 필요 6'), findsOneWidget);
    // 아래 버튼이 목록을 가리지 않고, 첫 분야가 바로 보임
    expect(t.getSize(find.byType(CustomScrollView)).height, greaterThan(700));
    expect(word('가족·육아').hitTestable(), findsOneWidget);
    await t.binding.handlePopRoute(); // 뒤로 가면 앱을 닫지 않고 타일로
    await t.pumpAndSettle();
    expect((find.byType(TileGrid).evaluate().length, state.listView), (1, false));
    expect(word('옆으로 넘기면 리스트로 볼 수 있어요'), findsNothing); // 한 번 넘겨 봤으면 적지 않음
    await t.fling(find.byType(PageView), const Offset(-250, 0), 1000);
    await t.pumpAndSettle();
    await t.fling(find.byType(PageView), const Offset(250, 0), 1000); // 왼쪽에서 오른쪽으로
    await t.pumpAndSettle();
    expect((find.byType(TileGrid).evaluate().length, state.listView), (1, false));
    // 조금만 밀거나 위아래로 밀면 그대로
    await t.drag(find.byType(PageView), const Offset(-60, 0));
    await t.pumpAndSettle();
    await t.fling(find.byType(PageView), const Offset(0, -300), 1000);
    await t.pumpAndSettle();
    expect(state.listView, isFalse);
    // 컴퓨터에서는 화살표 키로도
    await t.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await t.pumpAndSettle();
    expect(state.listView, isTrue);
    await t.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await t.pumpAndSettle();
    expect(state.listView, isFalse);
  });

  testWidgets('내 조건에서 답을 바꾸면 이어진 질문까지 묻고 결과가 바뀐다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    await pumpMain(t, state, examples[0].$2());
    expect(word('바꾸기'), findsNothing); // 메인화면에는 없고 마이페이지에 있음
    await tapOn(t, profile);
    await tapOn(t, find.bySemanticsLabel('내 조건 바꾸기'));
    await tapOn(t, word('하는 일'));
    await tapOn(t, word('가게를 해요'));
    await tapOn(t, word('네'));
    await next(t, '이렇게 바꾸기');
    expect(state.answers[Q.job], 'self');
    expect(state.result!.inField('shop'), isNotEmpty);

    // 구를 바꾸다가 그냥 나가면 원래 답 그대로
    await tapOn(t, word('구'));
    await t.tap(find.byKey(const ValueKey('gu-남구')));
    await t.pumpAndSettle();
    await t.tap(word('내 조건').first);
    await t.pumpAndSettle();
    expect(state.answers.gu, '북구');
  });

  testWidgets('아직 오지 않은 달은 아이가 태어난 달로 고를 수 없다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog, today: DateTime(2027, 1, 10));
    state.answers = Answers(age: 30, family: ['kid'], kidMonth: 5, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'none', Q.now: 'rest'});
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(home: const SetupPage(SetupStep.family))));
    await tapOn(t, find.byType(DropdownButton<int>).first);
    await t.tap(word('2027년').last);
    await t.pumpAndSettle();
    expect(state.answers.kidYear, 2027);
    expect(state.answers.kidMonth, isNull);
    expect(t.widget<DropdownButton<int>>(find.byType(DropdownButton<int>).last).items!.length, 1);
  });

  testWidgets('마이페이지에서 분야를 켜고 끈다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    await pumpMain(t, state, examples[2].$2());
    await tapOn(t, profile);
    await t.scrollUntilVisible(word('받은 지원'), 300, scrollable: find.byType(Scrollable).last);
    await tapOn(t, find.byType(Switch).last);
    expect(state.fieldChoice.values, [true]);
    final main = t.widget<Switch>(find.byType(Switch, skipOffstage: false).first);
    expect(main.onChanged, isNull); // 가장 큰 타일은 끌 수 없음
  });

  testWidgets('해가 바뀌어도 "올해"라고 틀리게 적지 않는다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog, today: DateTime(2027, 1, 8));
    await pumpMain(t, state, examples[0].$2());
    for (final page in [const FieldPage('closed'), const ItemPage('a13'), const MyPage()]) {
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: UniqueKey(), home: page)));
      await t.pumpAndSettle();
      expect(wordHas('올해'), findsNothing, reason: '$page'); // 2026년에 끝난 지원
    }
  });

  testWidgets('보고 있던 화면에서 조건이나 자료가 바뀌어도 깨지지 않는다', (t) async {
    setScreen(t, const Size(390, 844));
    for (final page in const [ItemPage('b1'), ItemPage('c7'), FieldPage('family'), FieldPage('senior'), PlanPage(), MyPage(), NewsPage(), AlarmPage(), MainPage()]) {
      final (:state, opened: _) = appState(catalog);
      state
        ..answers = (examples[1].$2()
          ..toggleFamily('parent', true)
          ..choose(Q.parentSame, 'yes'))
        ..apply();
      state.move(state.result!.find('b1'), Stage.applying);
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: UniqueKey(), home: page)));
      await t.pumpAndSettle();
      state
        ..answers = examples[0].$2() // 아이도 부모님도 없는 사람
        ..apply();
      await t.pumpAndSettle();
      expect(t.takeException(), isNull, reason: '$page');
      if (page is ItemPage) expect(word('지금은 볼 수 없는 지원이에요'), findsOneWidget);
    }
  });

  testWidgets('뜻밖의 오류가 나면 좁은 자리에서도 안내가 보인다', (t) async {
    await t.pumpWidget(const Center(child: SizedBox(width: 110, height: 60, child: BrokenPart())));
    expect(t.takeException(), isNull);
    expect(find.textContaining('보여주지 못했어요'), findsOneWidget);
  });

  testWidgets('주소를 열지 못하면 직접 쓸 수 있게 보여준다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog, canOpen: false);
    await pumpMain(t, state, examples[2].$2());
    await tapOn(t, tile('chat'));
    expect(wordHas('열지 못했어요. 주소: https://'), findsOneWidget);
  });

  testWidgets('한 화면에 큰 버튼은 하나뿐이다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    state
      ..answers = examples[2].$2()
      ..apply();
    for (final (i, stage) in Stage.values.indexed) {
      state.move(state.result!.find(['a20', 'c9', 'c1', 'c12', 'c15', 'a25'][i]), stage);
    }
    final pages = <String, Widget>{
      for (final s in SetupStep.values) s.label: SetupPage(s),
      '내 조건': const SummaryPage(), '점검': const ReviewPage(), '고르기': const PickPage(), '내 계획': const PlanPage(), '알림': const AlarmPage(), //
      for (final (x, _) in [...state.active, ...state.later, ...state.received]) ...{'계획 ${x.id}': PlanItemPage(x.id), '지원 ${x.id}': ItemPage(x.id)},
      '담지 않은 지원': ItemPage(state.result!.now.firstWhere((x) => state.progressOf(x) == null).id), '마감된 지원': const ItemPage('a24'), '다시 안 열리는 지원': const ItemPage('a1'), '행사': const ItemPage('e1'),
      for (final f in ['senior', 'job', 'closed']) f: FieldPage(f),
    };
    for (final MapEntry(key: name, value: page) in pages.entries) {
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: ValueKey(name), home: page)));
      await t.pumpAndSettle();
      expect(find.byType(BigButton, skipOffstage: false).evaluate().length, lessThanOrEqualTo(1), reason: name);
      // 목록을 펼치는 "더 보기"는 버튼으로 세지 않습니다. 알림에는 보내 보기 하나가 있습니다.
      final links = [for (final e in find.byType(LinkButton, skipOffstage: false).evaluate()) (e.widget as LinkButton).text].where((t) => !t.endsWith('더 보기'));
      expect(links, name == '알림' ? ['지금 한 번 보내 보기'].where((_) => links.isNotEmpty) : isEmpty, reason: name);
    }
    // 리스트는 채팅만. 마이페이지는 위쪽 프로필
    state.setListView(true);
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(key: ValueKey('list'), home: MainPage())));
    await t.pumpAndSettle();
    expect(t.widget<BigButton>(find.byType(BigButton)).text, '채팅으로 물어보기');
    await tapOn(t, profile);
    expect(find.byType(MyPage), findsOneWidget);
  });

  testWidgets('꼭 답하지 않아도 되는 화면은 비어 있으면 건너뛰기', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    state
      ..answers = examples[1].$2()
      ..answers.pick.removeWhere((k, _) => const [Q.staff, Q.sales, Q.insurance].contains(k))
      ..apply();
    await t.pumpWidget(AppScope(state: state, child: const MaterialApp(home: SummaryPage())));
    await t.pumpAndSettle();
    await tapOn(t, word('가게'));
    expect(word('건너뛰기'), findsOneWidget);
    await tapOn(t, word('있음'));
    expect(word('이렇게 바꾸기'), findsOneWidget);
  });
}
