// 폰마다 다른 화면 크기. 메인화면이 화면을 채우는지, 눕히면 나뉘는지, 노치와 키보드가 있어도 넘치지 않는지 봅니다.
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/common.dart';
import 'package:gwangcle/ui/detail/alarm_page.dart';
import 'package:gwangcle/ui/detail/item_page.dart';
import 'package:gwangcle/ui/detail/my_page.dart';
import 'package:gwangcle/ui/detail/plan_page.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/home/tile_grid.dart';
import 'package:gwangcle/ui/otter.dart';
import 'package:gwangcle/ui/review/pick_page.dart';
import 'package:gwangcle/ui/review/review_page.dart';
import 'package:gwangcle/ui/screen.dart';
import 'package:gwangcle/ui/setup/controls.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/setup/summary_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

/// 이름, 화면 크기, 위와 아래의 가려지는 자리(상태 표시줄, 홈 막대).
const phones = [
  ('갤럭시 S8', Size(360, 640), 24.0, 0.0),
  ('갤럭시 S24', Size(360, 780), 28.0, 16.0),
  ('갤럭시 S24 울트라', Size(412, 915), 32.0, 16.0),
  ('갤럭시 Z 폴드 접음', Size(344, 882), 30.0, 16.0),
  ('갤럭시 Z 폴드 펼침', Size(673, 841), 30.0, 16.0),
  ('아이폰 SE', Size(375, 667), 20.0, 0.0),
  ('아이폰 15', Size(393, 852), 59.0, 34.0),
  ('아이폰 16 프로 맥스', Size(440, 956), 62.0, 34.0),
];

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  AppState person(int i) => appState(catalog, alarms: FakeAlarms(), askAi: (_) async => null).state
    ..answers = examples[i].$2()
    ..apply();

  void setNotch(WidgetTester t, {double left = 0, double top = 0, double right = 0, double bottom = 0}) {
    final p = FakeViewPadding(left: left, top: top, right: right, bottom: bottom);
    t.view
      ..padding = p
      ..viewPadding = p;
    addTearDown(t.view.reset);
  }

  Future<void> open(WidgetTester t, AppState state, Widget page) async {
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(key: UniqueKey(), theme: appTheme(), home: page)));
    await t.pumpAndSettle();
  }

  for (final (name, size, up, down) in phones) {
    testWidgets('$name: 메인화면이 화면을 채운다', (t) async {
      for (var i = 0; i < 3; i++) {
        setScreen(t, size);
        setNotch(t, top: up, bottom: down);
        await open(t, person(i), const MainPage());
        final foot = t.getRect(wordHas('기준이에요')), grid = t.getRect(find.byType(TileGrid)), last = t.getRect(tile('due')), card = t.getRect(find.byKey(const ValueKey('benefits'))), end = t.getRect(find.byType(PageView)).bottom;
        expect(size.height - down - end, lessThan(40)); // 아래에는 화면이 둘이라는 점만
        // 타일이 화면 폭을 다 쓴다
        expect(grid.width, greaterThan(size.width - 50), reason: '$i');
        // 타일이 많은 사람도 요즘 폰에서는 타일이 모두 한 화면에 보이고, 그 아래의 공공데이터 카드와 안내 글만 내려갈 수 있습니다. 작은 폰은 조금 내려서 봅니다.
        if (foot.bottom > end) {
          if (size.height > 700) expect(last.bottom, lessThanOrEqualTo(end), reason: '$i: ${last.bottom} > $end');
          expect(foot.bottom - end, lessThan(size.height > 700 ? 130 : 250), reason: '$i');
        } else {
          expect(end - foot.bottom, lessThan(20), reason: '$i: 아래가 비지 않아야 함');
          expect(card.top - last.bottom, lessThan(size.height * .08), reason: '$i: 타일이 남는 높이를 채워야 함');
        }
        expect(t.takeException(), isNull);
        await t.pumpWidget(const SizedBox());
      }
    });
  }

  testWidgets('큰 화면에서는 글자도 함께 커지고, 보통 폰에서는 그대로다', (t) async {
    double zoom(double w, double h) => Screen(Size(w, h)).zoom;
    expect([zoom(360, 780), zoom(390, 844), zoom(844, 390)], [1, 1, 1]);
    expect(zoom(320, 568), inInclusiveRange(.95, .99));
    expect(zoom(430, 932), greaterThan(1));
    expect(zoom(820, 1180), greaterThan(zoom(673, 841)));
    // 이용자가 폰에서 키운 글자 크기도 그대로 곱해짐
    setScreen(t, const Size(820, 1180), text: 1.5);
    late double scale;
    await t.pumpWidget(MaterialApp(
      home: PageBody(
        child: Builder(builder: (context) {
          scale = MediaQuery.textScalerOf(context).scale(10);
          return const SizedBox();
        }),
      ),
    ));
    expect(scale, closeTo(15 * zoom(820, 1180), .01));
  });

  testWidgets('눕히면 제목은 왼쪽, 내용은 오른쪽. 노치에 가리지 않는다', (t) async {
    setScreen(t, const Size(844, 390));
    setNotch(t, left: 47, right: 47, bottom: 21);
    final state = person(1)..setPicked(['b1', 'b9', 'a20']);
    state.answers.choose(Q.parentSame, 'no');
    final pages = <String, Widget>{
      for (final s in SetupStep.values) s.label: SetupPage(s),
      '내 조건': const SummaryPage(), '점검': const ReviewPage(), '고르기': const PickPage(), '내 계획': const PlanPage(), '알림': const AlarmPage(), '마이': const MyPage(), '지원': const ItemPage('b1'), //
    };
    for (final MapEntry(key: name, value: page) in pages.entries) {
      await open(t, state, page);
      expect(t.takeException(), isNull, reason: name);
      final title = t.getRect(find.byWidgetPredicate((w) => w is Semantics && w.properties.header == true).first);
      expect(title.left, greaterThanOrEqualTo(47), reason: name);
      final whole = name == SetupStep.start.label; // 시작 화면은 나눌 내용이 없어 카드 하나를 넓게 씀
      if (!whole) expect(title.right, lessThan(844 * .5), reason: name);
      if (page is SetupPage || page is PickPage) {
        final button = t.getRect(find.byType(BigButton).last); // 버튼은 내리지 않아도 보임
        expect(button.bottom, lessThanOrEqualTo(390), reason: name);
        expect(button.right, whole ? lessThanOrEqualTo(844 - 47) : lessThan(844 * .5), reason: name);
      }
    }
  });

  testWidgets('눕힌 메인화면은 양옆으로 나뉘고, 묶음을 펼쳐도 그 쪽에만 나온다', (t) async {
    setScreen(t, const Size(844, 390));
    setNotch(t, left: 47, right: 47, bottom: 21);
    await open(t, person(0), const MainPage());
    final grid = t.getRect(find.byType(TileGrid)), first = t.getRect(tile('today')), due = t.getRect(tile('due'));
    expect(first.left, closeTo(grid.left, 1));
    expect(due.left, greaterThan(grid.center.dx - 4)); // 오른쪽 절반
    expect(t.getRect(tile('money')).bottom, closeTo(due.bottom, 1)); // 양쪽 아래가 맞음
    await tapOn(t, tile('money'));
    final fold = t.getRect(word('접기'));
    expect(fold.right, lessThan(grid.center.dx));
    expect(t.getRect(tile('job')).top, closeTo(t.getRect(find.byType(TileGrid)).top, 200)); // 오른쪽은 그대로
    expect(t.takeException(), isNull);
  });

  testWidgets('쓰는 도중에 화면을 돌리거나 접었다 펴도 하던 것이 그대로다', (t) async {
    setScreen(t, const Size(390, 844));
    final state = person(0)..setPicked(['a20']);
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SetupPage(SetupStep.me))));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextField).first, '31');
    for (final size in const [Size(844, 390), Size(673, 841), Size(280, 653), Size(390, 844)]) {
      t.view.physicalSize = size * t.view.devicePixelRatio;
      await t.pumpAndSettle();
      expect(t.takeException(), isNull, reason: '$size');
      expect(find.widgetWithText(AgeStepper, '31'), findsOneWidget, reason: '$size');
    }
    await open(t, state, const MainPage());
    await tapOn(t, tile('plan'));
    for (final size in const [Size(844, 390), Size(673, 841), Size(280, 653), Size(390, 844)]) {
      t.view.physicalSize = size * t.view.devicePixelRatio;
      await t.pumpAndSettle();
      expect(t.takeException(), isNull, reason: '$size');
      expect(find.descendant(of: tile('plan'), matching: word('1건 모두 보기')), findsOneWidget, reason: '$size');
    }
  });

  testWidgets('키보드가 올라와도 나이 칸과 버튼이 가려지지 않는다', (t) async {
    for (final (size, keyboard) in const [(Size(360, 640), 280.0), (Size(320, 568), 253.0), (Size(844, 390), 200.0)]) {
      setScreen(t, size);
      t.view.viewInsets = FakeViewPadding(bottom: keyboard * t.view.devicePixelRatio);
      addTearDown(t.view.reset);
      await open(t, person(0), const SetupPage(SetupStep.me));
      expect(t.takeException(), isNull, reason: '$size');
      final field = t.getRect(find.byType(TextField).first), button = t.getRect(find.byType(BigButton).last);
      expect(button.bottom, lessThanOrEqualTo(size.height - keyboard + 1), reason: '$size');
      expect(field.top, lessThan(size.height - keyboard), reason: '$size');
    }
  });

  testWidgets('수달은 자리가 있을 때만 나오고, 화면 읽기에서는 건너뛴다', (t) async {
    final handle = t.ensureSemantics();
    Future<void> show(Size size, {double text = 1}) async {
      setScreen(t, size);
      t.platformDispatcher.textScaleFactorTestValue = text;
      await t.pumpWidget(const SizedBox());
      await pumpApp(t, appState(catalog).state);
    }

    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    await show(const Size(390, 844));
    expect(find.byType(OtterImage), findsOneWidget);
    expect(word(appName), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('수달|otter')), findsNothing);
    // 시작 화면에는 안내 카드와 시작하기만 있다.
    expect(find.byType(SoftCard), findsOneWidget);
    expect(find.byType(BigButton), findsOneWidget);
    final card = t.getRect(find.byType(SoftCard)), button = t.getRect(find.byType(BigButton));
    expect(button.top - card.bottom, closeTo(20, 1)); // 빈자리 없이 카드가 채운다
    await show(const Size(844, 390)); // 눕힌 폰에서는 글 오른쪽에
    expect(t.getRect(find.byType(OtterImage)).left, greaterThan(t.getRect(find.byWidgetPredicate((w) => w is Semantics && w.properties.header == true).first).left + 300));
    await show(const Size(280, 653), text: 2); // 좁은 폰에서 글자를 가장 크게
    expect(find.byType(OtterImage), findsNothing);
    expect(t.takeException(), isNull);
    handle.dispose();
  });

  test('수달 그림의 비율이 파일과 같다', () async {
    for (final pose in Otter.values) {
      final data = await rootBundle.load('assets/images/otter_${pose.name}.webp');
      final frame = await (await ui.instantiateImageCodec(data.buffer.asUint8List())).getNextFrame();
      expect(frame.image.width / frame.image.height, closeTo(pose.ratio, .01), reason: pose.name);
    }
  });
}
