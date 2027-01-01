import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/app.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/daily.dart';
import 'package:gwangcle/state/ai_client.dart';
import 'package:gwangcle/state/alarms.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/state/photo.dart';
import 'package:gwangcle/state/store.dart';
import 'package:gwangcle/state/updater.dart';
import 'package:gwangcle/ui/common.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

final demoDay = DateTime(2026, 12, 29);

/// 글자가 실제 크기로 그려지게 앱의 글꼴을 불러옵니다. 글이 넘치면 테스트가 실패합니다.
Future<void> loadFonts() async {
  final loader = FontLoader('Pretendard');
  for (final w in const ['Regular', 'SemiBold', 'Bold']) {
    loader.addFont(rootBundle.load('assets/fonts/Pretendard-$w.otf'));
  }
  await loader.load();
}

/// 열린 주소를 모아 두는 상태.
({AppState state, List<String> opened}) appState(Catalog catalog, {DateTime? today, DateTime Function()? clock, bool canOpen = true, AskAi? askAi, Store? store, Alarms alarms = const NoAlarms(), FetchUpdate? fetchUpdate, bool demo = false, PickPhoto? pickPhoto, FetchUpdate? fetchBenefits}) {
  final opened = <String>[];
  final state = AppState(catalog, clock: clock ?? () => today ?? demoDay, open: (uri) async {
    opened.add('$uri');
    return canOpen;
  }, askAi: askAi, store: store, alarms: alarms, fetchUpdate: fetchUpdate, demo: demo, pickPhoto: pickPhoto ?? () async => null, fetchBenefits: fetchBenefits);
  return (state: state, opened: opened);
}

void setScreen(WidgetTester tester, Size size, {double text = 1}) {
  tester.view
    ..physicalSize = size
    ..devicePixelRatio = 1;
  tester.platformDispatcher.textScaleFactorTestValue = text;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
}

/// 처음 화면부터 시작합니다.
Future<void> pumpApp(WidgetTester tester, AppState state) async {
  await tester.pumpWidget(GwangcleApp(state));
  await tester.pumpAndSettle();
}

/// 고른 답으로 바로 메인화면을 엽니다.
Future<void> pumpMain(WidgetTester tester, AppState state, Answers answers) async {
  state
    ..answers = answers
    ..apply();
  await tester.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const MainPage())));
  await tester.pumpAndSettle();
}

/// 화면 밖에 있으면 보이게 한 뒤 누릅니다.
Future<void> tapOn(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

/// 메인화면 위쪽의 프로필. 누르면 마이페이지가 열립니다.
final profile = find.byKey(const ValueKey('profile'));

Finder tile(String key) => find.byKey(ValueKey('tile-$key'));

/// 화면의 글을 찾습니다. 보이지 않는 이음표는 빼고 비교합니다.
Finder word(String text) => find.byWidgetPredicate((w) => w is Words && w.data == text, description: '글 "$text"');
Finder wordHas(String text) => find.byWidgetPredicate((w) => w is Words && w.data.contains(text), description: '글에 "$text"');

/// 앱을 껐다 켠 것처럼 이어서 쓸 수 있는 저장소. 실제처럼 글로 바꿨다가 다시 읽습니다.
class MemoryStore implements Store {
  Uint8List? photo;
  @override
  Uint8List? readPhoto() => photo;
  @override
  Future<void> writePhoto(Uint8List? png) async => photo = png;

  String? text;
  @override
  Json? read() => text == null ? null : jsonDecode(text!) as Json;
  @override
  Future<void> write(Json data) async => text = jsonEncode(data);
  @override
  Future<void> clear() async => text = photo = null;

  String? data;
  @override
  Json? readData() => data == null ? null : jsonDecode(data!) as Json;
  @override
  Future<void> writeData(Json value) async => data = jsonEncode(value);
}

/// 맡긴 알림을 모아 두는 폰.
class FakeAlarms implements Alarms {
  FakeAlarms({this.allowed = true});
  final bool allowed;
  List<DayMessage> messages = [];
  int hour = 0, minute = 0;
  final shown = <DayMessage>[];
  @override
  bool get supported => true;
  @override
  Future<bool> askPermission() async => allowed;
  @override
  Future<void> replace(List<DayMessage> messages, {required int hour, required int minute}) async {
    this
      ..messages = messages
      ..hour = hour
      ..minute = minute;
  }

  @override
  Future<void> showNow(DayMessage message) async => shown.add(message);
}

/// 타일 안에 그려진 아이콘 이름.
List<String> iconsIn(String key) => [for (final e in find.descendant(of: tile(key), matching: find.byType(LineIcon)).evaluate()) (e.widget as LineIcon).name];
