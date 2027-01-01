// 자료를 받지 못했을 때: 자동으로 다시 받아 보고, 그래도 안 되면 버튼을 보여줍니다.
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/ui/load_failed.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

/// 처음 [failures]번은 끊기는 인터넷.
class _Flaky extends CachingAssetBundle {
  _Flaky(this.failures);
  final int failures;
  final calls = <String, int>{};

  @override
  Future<ByteData> load(String key) {
    final n = calls.update(key, (n) => n + 1, ifAbsent: () => 1);
    return n <= failures ? throw FlutterError('끊김') : rootBundle.load(key);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('두 번까지 끊겨도 자료를 받는다', () async {
    final bundle = _Flaky(2);
    final c = await Catalog.load(bundle: bundle, pause: Duration.zero);
    expect((c.youth.length, c.senior.length), (30, 41));
    expect(bundle.calls.values, everyElement(3));
  });

  test('계속 끊기면 오류를 알린다', () => expectLater(Catalog.load(bundle: _Flaky(9), pause: Duration.zero), throwsA(anything)));

  testWidgets('다시 불러오기를 누르면 다시 받아 보고, 실패하면 버튼이 돌아온다', (t) async {
    setScreen(t, const Size(320, 568), text: 2);
    var tries = 0;
    await t.pumpWidget(LoadFailed(onRetry: () async {
      tries++;
      await Future<void>.delayed(const Duration(seconds: 1));
    }));
    await t.tap(word('다시 불러오기'));
    await t.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    await t.pump(const Duration(seconds: 1));
    await t.pump();
    expect(tries, 1);
    expect(word('다시 불러오기'), findsOneWidget);
  });
}
