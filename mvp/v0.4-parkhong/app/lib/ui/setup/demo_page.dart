import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/steps.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../review/step_frame.dart';
import '../theme.dart';
import 'setup_page.dart';

/// 처음 화면. 시연용 주소(주소 뒤에 ?demo)로 열었으면 예시 인물을 고르는 화면입니다.
Widget firstPage(AppState state) => state.demo ? const DemoPage() : const SetupPage(SetupStep.start);

/// 발표와 영상에 쓰는 화면: 예시 인물을 고르거나 처음부터 직접 고릅니다. 날짜는 고정되어 있습니다. 이용자에게 보이는 화면에는 나오지 않습니다.
class DemoPage extends StatelessWidget {
  const DemoPage({super.key});

  void _open(BuildContext context, int? i) {
    AppScope.read(context).useExample(i);
    Navigator.push(context, SetupPage.route(i == null ? SetupStep.start : SetupStep.priority));
  }

  @override
  Widget build(BuildContext context) => StepFrame(
        back: '',
        title: '시연용\n예시 인물',
        subtitle: '모두 가상 인물이에요. 여기서 고른 내용은 저장하지 않아요.',
        bottom: [BigButton('처음부터 직접 고르기', onTap: () => _open(context, null))],
        children: [
          const SizedBox(height: 4),
          Words('${AppScope.of(context).today.year}년 ${AppScope.of(context).today.month}월 ${AppScope.of(context).today.day}일로 고정한 화면이에요.', style: ts(15.5, color: C.sub)),
          const SizedBox(height: 14),
          for (final (i, (label, _)) in examples.indexed)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Tappable(
                onTap: () => _open(context, i),
                color: C.card,
                radius: 18,
                child: Container(
                  constraints: const BoxConstraints(minHeight: 64),
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  alignment: Alignment.centerLeft,
                  child: Words(label, style: ts(17, weight: w600, color: C.ink)),
                ),
              ),
            ),
        ],
      );
}
