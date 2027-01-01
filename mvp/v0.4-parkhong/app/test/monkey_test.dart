// 아무 순서로나 누르기. 날을 넘기고, 앱을 껐다 켜고, 뒤로 가고, 나이를 적으면서 깨지는 곳이 없는지 봅니다.
// 더 오래: flutter test --dart-define=SEEDS=30 --dart-define=STEPS=400 test/monkey_test.dart
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/app.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

const _seeds = int.fromEnvironment('SEEDS', defaultValue: 4), _steps = int.fromEnvironment('STEPS', defaultValue: 120), _from = int.fromEnvironment('FROM');

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  for (var seed = _from; seed < _from + _seeds; seed++) {
    testWidgets('무작위 $seed', (t) async {
      final random = Random(seed), store = MemoryStore(), trail = <String>[];
      setScreen(t, const [Size(390, 844), Size(320, 568), Size(820, 1180)][seed % 3], text: const [1.0, 1.0, 1.3, 2.0][seed % 4]);
      var day = DateTime(2026, 12, 28 + random.nextInt(14), 9);
      AppState open() => appState(catalog, clock: () => day, store: store, alarms: FakeAlarms(), askAi: seed.isEven ? null : (_) async => null, demo: seed % 4 != 3).state;
      var state = open();
      Future<void> start() async {
        await t.pumpWidget(const SizedBox()); // 앞의 화면까지 모두 닫아야 껐다 켠 것이 됨
        await t.pumpWidget(GwangcleApp(state));
        await t.pumpAndSettle();
      }

      await start();
      for (var i = 0; i < _steps; i++) {
        final roll = random.nextInt(100);
        if (roll < 3) {
          day = day.add(Duration(days: 1 + random.nextInt(20)));
          trail.add('날을 넘김 ${day.month}/${day.day}');
          state.refreshDay();
        } else if (roll < 6) {
          trail.add('껐다 켬');
          state = open();
          await start();
        } else if (roll < 14) {
          trail.add('뒤로');
          await t.binding.handlePopRoute();
        } else if (roll < 18 && find.byType(TextField).hitTestable().evaluate().isNotEmpty) {
          final age = '${random.nextInt(100)}';
          trail.add('나이 $age');
          await t.enterText(find.byType(TextField).hitTestable().first, age);
        } else if (roll < 30 && find.byType(Scrollable).hitTestable().evaluate().isNotEmpty) {
          trail.add('밀기');
          await t.drag(find.byType(Scrollable).hitTestable().first, Offset(0, random.nextBool() ? -400 : 400), warnIfMissed: false);
        } else {
          final buttons = [
            for (final e in find.byWidgetPredicate((w) => (w is InkWell && w.onTap != null) || (w is TextButton && w.onPressed != null)).hitTestable().evaluate()) e,
          ];
          if (buttons.isEmpty) continue;
          final target = buttons[random.nextInt(buttons.length)], box = target.renderObject! as RenderBox;
          final words = find.descendant(of: find.byElementPredicate((e) => e == target), matching: find.byType(RichText)).evaluate();
          final name = words.isEmpty ? '${target.widget.runtimeType}' : (words.first.widget as RichText).text.toPlainText().replaceAll('\u2060', '');
          // Flutter의 시간 고르기 창은 빠르게 누르면 개발용 경고를 냅니다. 우리 코드가 아니고 배포한 앱에는 없어서 뺍니다.
          if (name == '알림 시간') continue;
          trail.add('누름 $name');
          await t.tapAt(box.localToGlobal(box.size.center(Offset.zero)));
        }
        await t.pumpAndSettle(const Duration(milliseconds: 100), EnginePhase.sendSemanticsUpdate, const Duration(seconds: 20));
        final error = t.takeException();
        expect(error, isNull, reason: '${error is Error ? error.stackTrace.toString().split('\n').where((l) => l.contains('gwangcle')).take(6).join('\n') : ''}\n$i번째. 마지막에 한 일: ${trail.skip(max(0, trail.length - 12)).join(' → ')}');
      }
      await t.pumpWidget(const SizedBox());
    });
  }
}
