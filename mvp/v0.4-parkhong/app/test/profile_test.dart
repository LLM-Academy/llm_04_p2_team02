// 메인화면 위쪽의 프로필과 마이페이지의 사진.
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/state/photo.dart';
import 'package:gwangcle/ui/detail/my_page.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/profile.dart';
import 'package:gwangcle/ui/setup/summary_page.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

/// 왼쪽 절반은 빨강, 오른쪽 절반은 파랑인 사진.
Future<Uint8List> twoColors(int w, int h) async {
  final recorder = ui.PictureRecorder();
  ui.Canvas(recorder)
    ..drawRect(ui.Rect.fromLTWH(0, 0, w / 2, h * 1.0), ui.Paint()..color = const Color(0xffff0000))
    ..drawRect(ui.Rect.fromLTWH(w / 2, 0, w / 2, h * 1.0), ui.Paint()..color = const Color(0xff0000ff));
  final image = await recorder.endRecording().toImage(w, h);
  return (await image.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List();
}

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  test('사진은 가운데를 네모로 잘라 작게 줄인다', () async {
    final small = await squarePhoto(await twoColors(600, 200));
    final image = (await (await ui.instantiateImageCodec(small)).getNextFrame()).image;
    expect((image.width, image.height), (240, 240));
    final px = (await image.toByteData())!;
    int red(int x) => px.getUint8((120 * 240 + x) * 4);
    expect([red(5), red(115), red(125), red(234)], [255, 255, 0, 0]); // 늘어나지 않고 가운데가 남음
    expect(small.length, lessThan(200000));
    await expectLater(squarePhoto(Uint8List.fromList([1, 2, 3])), throwsA(anything));
  });

  testWidgets('위쪽 어디를 눌러도 마이페이지가 열리고, 조건은 거기에서 바꾼다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    await pumpMain(t, state, examples[0].$2());
    for (final spot in [word('마이페이지'), find.byType(Avatar), wordHas('27세')]) {
      await t.tap(spot);
      await t.pumpAndSettle();
      expect(find.byType(MyPage), findsOneWidget);
      await tapOn(t, word('뒤로'));
      expect(find.byType(MyPage), findsNothing);
    }
    await tapOn(t, profile);
    await tapOn(t, find.bySemanticsLabel('내 조건 바꾸기'));
    expect(find.byType(SummaryPage), findsOneWidget);
    await tapOn(t, word('뒤로'));
    expect(find.byType(MyPage), findsOneWidget); // 뒤로는 온 곳으로
    await tapOn(t, find.bySemanticsLabel('내 조건 바꾸기'));
    await tapOn(t, word('메인화면 보기'));
    expect((find.byType(MyPage).evaluate().length, find.byType(MainPage).evaluate().length), (0, 1)); // 적힌 대로 메인화면으로
  });

  testWidgets('사진을 넣고 지우고, 껐다 켜도 남고, 모두 지우면 함께 지워진다', (t) async {
    setScreen(t, const Size(390, 844));
    final png = (await t.runAsync(() async => squarePhoto(await twoColors(300, 300))))!, store = MemoryStore();
    Uint8List? next = png;
    final (:state, opened: _) = appState(catalog, store: store, pickPhoto: () async => next);
    await pumpMain(t, state, examples[0].$2());
    await tapOn(t, profile);
    expect(word('이 기기에만 저장해요.'), findsOneWidget);
    expect(word('지우기'), findsNothing);
    await tapOn(t, word('사진 넣기'));
    expect((state.photo, store.photo), (png, png));
    expect(find.byWidgetPredicate((w) => w is Image && w.image is MemoryImage), findsOneWidget);

    next = null; // 고르지 않고 닫음
    await tapOn(t, word('사진 바꾸기'));
    expect(state.photo, png);

    final again = appState(catalog, store: store).state;
    expect((again.photo, store.text!.contains('photo')), (png, false)); // 다른 내용과 따로 저장

    await tapOn(t, word('지우기'));
    expect((state.photo, store.photo), (null, null));
    expect(word('사진 넣기'), findsOneWidget);

    next = png;
    await tapOn(t, word('사진 넣기'));
    await state.forget();
    expect((state.photo, store.photo), (null, null));
  });

  testWidgets('열 수 없는 사진이면 알려주고 그대로 둔다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog, pickPhoto: () async => throw Exception('모르는 형식'));
    await pumpMain(t, state, examples[0].$2());
    await tapOn(t, profile);
    await tapOn(t, word('사진 넣기'));
    expect(word('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.'), findsOneWidget);
    expect((state.photo, t.takeException()), (null, null));
  });

  testWidgets('마이페이지에서 고른 보는 방식으로 돌아온다', (t) async {
    setScreen(t, const Size(390, 844));
    final (:state, opened: _) = appState(catalog);
    await pumpMain(t, state, examples[0].$2());
    await tapOn(t, profile);
    await t.scrollUntilVisible(word('리스트'), 200, scrollable: find.byType(Scrollable).last);
    await tapOn(t, word('리스트'));
    await tapOn(t, word('뒤로'));
    expect(wordHas('살펴볼 지원'), findsOneWidget);
    expect(word('채팅으로 물어보기').hitTestable(), findsOneWidget);
  });
}
