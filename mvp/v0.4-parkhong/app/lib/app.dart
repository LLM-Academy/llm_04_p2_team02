import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'state/app_state.dart';
import 'ui/detail/item_page.dart';
import 'ui/detail/plan_page.dart';
import 'ui/home/main_page.dart';
import 'ui/setup/demo_page.dart';
import 'ui/theme.dart';

class GwangcleApp extends StatefulWidget {
  const GwangcleApp(this.state, {super.key, this.fromAlarm = false});
  final AppState state;

  /// 알림을 눌러서 앱이 켜졌는지.
  final bool fromAlarm;

  static final _navigator = GlobalKey<NavigatorState>();

  /// 알림을 눌렀을 때: 확인할 것이나 진행 중인 것이 있으면 내 계획, 없으면 오늘의 추천을 엽니다.
  static void openAlarm(AppState state) {
    final navigator = _navigator.currentState;
    if (navigator == null || state.result == null) return;
    state.refreshDay();
    final pick = state.todayPick, plan = state.active.isNotEmpty || state.questions.isNotEmpty;
    if (!plan && pick == null) return;
    navigator
      ..popUntil((route) => route.isFirst)
      ..push(MaterialPageRoute<void>(builder: (_) => plan ? const PlanPage() : ItemPage(pick!.item.id)));
  }

  @override
  State<GwangcleApp> createState() => _GwangcleAppState();
}

class _GwangcleAppState extends State<GwangcleApp> {
  late final AppLifecycleListener _life;

  @override
  void initState() {
    super.initState();
    _life = AppLifecycleListener(onResume: widget.state.refreshDay);
    if (widget.fromAlarm) WidgetsBinding.instance.addPostFrameCallback((_) => GwangcleApp.openAlarm(widget.state));
  }

  @override
  void dispose() {
    _life.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AppScope(
        state: widget.state,
        child: MaterialApp(
          navigatorKey: GwangcleApp._navigator,
          title: appName + appNameMeaning,
          debugShowCheckedModeBanner: false,
          theme: appTheme(),
          locale: const Locale('ko'),
          supportedLocales: const [Locale('ko')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(value: SystemUiOverlayStyle.dark, child: child!),
          // 전에 조건을 다 골랐으면 바로 메인화면
          home: widget.state.result == null ? firstPage(widget.state) : const MainPage(),
        ),
      );
}
