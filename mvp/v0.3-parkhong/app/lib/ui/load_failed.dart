import 'package:material_ui/material_ui.dart';

import 'common.dart';
import 'theme.dart';

/// 지원 자료를 받지 못해 시작할 수 없을 때.
class LoadFailed extends StatefulWidget {
  const LoadFailed({super.key, required this.onRetry});
  final Future<void> Function() onRetry;

  @override
  State<LoadFailed> createState() => _LoadFailedState();
}

class _LoadFailedState extends State<LoadFailed> {
  bool _trying = false;

  Future<void> _retry() async {
    setState(() => _trying = true);
    await widget.onRetry(); // 되면 앱 화면으로 바뀌고, 안 되면 이 화면이 다시 나옵니다.
    if (mounted) setState(() => _trying = false);
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: appName + appNameMeaning,
        debugShowCheckedModeBanner: false,
        theme: appTheme(),
        home: PageFrame(
          body: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 360),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Words('지원 자료를 불러오지 못했어요', textAlign: TextAlign.center, style: ts(21, weight: w700, height: 1.35, color: C.ink)),
                    const SizedBox(height: 8),
                    Words('인터넷 연결을 확인하고 다시 불러와 주세요.', textAlign: TextAlign.center, style: ts(16, color: C.sub)),
                    const SizedBox(height: 24),
                    if (_trying) const CircularProgressIndicator(color: C.strong) else BigButton('다시 불러오기', onTap: _retry),
                  ]),
                ),
              ),
            ),
          ),
        ),
      );
}
