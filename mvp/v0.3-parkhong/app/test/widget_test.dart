// 앱이 켜지고 시작 화면이 보이는지 봅니다. 자세한 흐름은 app_flow_test.dart에 있습니다.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/ui/theme.dart';

import 'helpers.dart';

void main() {
  testWidgets('앱을 켜면 시작 화면이 나온다', (tester) async {
    // 50KB가 넘는 자료는 따로 읽으므로, 검사용 시간이 아닌 실제 시간에 읽습니다.
    final catalog = (await tester.runAsync(Catalog.load))!;
    await pumpApp(tester, appState(catalog).state);
    expect(word('시작하기'), findsOneWidget);
    expect(wordHas('예시 인물'), findsNothing); // 시연용 주소에서만 나옴
  });

  test('앱, 인터넷 창, 폰 바탕화면의 이름이 같다', () {
    String read(String path) => File(path).readAsStringSync();
    final manifest = jsonDecode(read('web/manifest.json')) as Map<String, dynamic>;
    expect(manifest['name'], '$appName$appNameMeaning');
    expect(manifest['short_name'], appName);
    expect(read('web/index.html'), allOf(contains('<title>$appName$appNameMeaning</title>'), contains('app-title" content="$appName"')));
    expect(read('android/app/src/main/AndroidManifest.xml'), contains('android:label="$appName"'));
    expect(read('ios/Runner/Info.plist'), contains('<string>$appName</string>'));
  });

  test('앱 아이콘이 적어 둔 크기로 있다', () {
    // PNG의 17번째부터 가로, 세로, 26번째가 색의 종류. (2는 투명 없음)
    (int, int, int) info(String path) {
      final b = ByteData.sublistView(File(path).readAsBytesSync(), 16, 26);
      return (b.getUint32(0), b.getUint32(4), b.getUint8(9));
    }

    final manifest = jsonDecode(File('web/manifest.json').readAsStringSync()) as Map<String, dynamic>;
    for (final icon in (manifest['icons'] as List).cast<Map<String, dynamic>>()) {
      final (w, h, _) = info('web/${icon['src']}');
      expect('${w}x$h', icon['sizes'], reason: '${icon['src']}');
    }
    // 아이폰은 투명한 곳을 검게 칠하고, 앱스토어는 받지 않습니다.
    const ios = 'ios/Runner/Assets.xcassets/AppIcon.appiconset';
    expect(info('web/icons/apple-touch-icon.png'), (180, 180, 2));
    expect(info('$ios/Icon-App-1024x1024@1x.png'), (1024, 1024, 2));
  });
}
