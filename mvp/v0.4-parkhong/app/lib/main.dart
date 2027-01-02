import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'app.dart';
import 'domain/catalog.dart';
import 'state/ai_client.dart';
import 'state/alarms.dart';
import 'state/app_state.dart';
import 'state/store.dart';
import 'state/updater.dart';
import 'ui/broken.dart';
import 'ui/load_failed.dart';

/// 시연할 때 기준 날짜를 정하려면: flutter run --dart-define=TODAY=2026-12-30
/// 정하지 않으면 오늘 날짜를 씁니다. 날짜를 정하면 알림은 예약하지 않습니다.
const _today = String.fromEnvironment('TODAY');

/// 시연용 주소의 날짜. 언제 열어도 같은 화면이 나오게 고정합니다. 실제 앱은 오늘 날짜를 씁니다.
final _demoDay = DateTime(2026, 12, 30);

/// 시연용 주소인지. 웹에서는 주소 뒤에 ?demo를 붙이고, 폰에서는 --dart-define=DEMO=true로 실행합니다.
final _demo = const bool.fromEnvironment('DEMO') || kIsWeb && Uri.base.queryParameters.containsKey('demo');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (!kDebugMode) ErrorWidget.builder = (_) => const BrokenPart();
  try {
    await _start();
  } on Object catch (e) {
    debugPrint('앱을 시작하지 못함: $e');
    runApp(LoadFailed(onRetry: main));
  }
}

Future<void> _start() async {
  final fixed = DateTime.tryParse(_today) ?? (_demo ? _demoDay : null);
  late final AppState state;
  final (catalog, store, (alarms, fromAlarm)) = await (Catalog.load(), DeviceStore.open(), PhoneAlarms.open(() => GwangcleApp.openAlarm(state))).wait;
  state = AppState(catalog, clock: fixed == null ? null : () => fixed, askAi: askAiAt(reviewUrl), store: _demo ? null : store, demo: _demo, alarms: alarms, fixedDay: fixed != null, fetchUpdate: _demo ? null : updateFrom(), fetchBenefits: benefitsFrom());
  runApp(GwangcleApp(state, fromAlarm: fromAlarm));
  // 화면을 먼저 보여주고, 새 자료는 뒤에서 받습니다.
  unawaited(state.lookForUpdate());
  unawaited(state.lookForBenefits());
}
