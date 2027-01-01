import 'package:material_ui/material_ui.dart';

import '../common.dart';
import '../otter.dart';
import '../screen.dart';
import '../setup/setup_page.dart';
import '../theme.dart';

/// 점검과 고르기 화면의 틀. 조건 고르기와 같은 모양입니다.
class StepFrame extends StatelessWidget {
  const StepFrame({super.key, required this.title, required this.subtitle, required this.children, required this.bottom, this.back = '이전', this.otter});
  final String title, subtitle, back;
  final List<Widget> children, bottom;

  /// 제목 오른쪽의 수달.
  final Otter? otter;

  @override
  Widget build(BuildContext context) => PageFrame(
        body: SafeArea(
          child: SplitFrame(
            top: back.isEmpty ? null : Align(alignment: Alignment.centerLeft, child: BackLink(back)),
            titleTop: back.isEmpty ? 32 : 6,
            title: [
              BesideOtter(otter, height: 88, child: Semantics(header: true, child: Words(title, style: ts(27, weight: w700, height: 1.38, spacing: -.5, color: C.ink)))),
              const SizedBox(height: 8),
              Semantics(liveRegion: true, child: Words(subtitle, style: ts(15.5, color: C.sub))),
            ],
            bottom: bottom.isEmpty ? null : Column(mainAxisSize: MainAxisSize.min, children: bottom),
            children: children,
          ),
        ),
      );
}

/// 화면 안의 작은 제목.
class StepTitle extends StatelessWidget {
  const StepTitle(this.text, {super.key, this.tail = ''});
  final String text, tail;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 24, bottom: 10),
        child: Semantics(header: true, child: Words(text, tail: tail, tailStyle: ts(14, color: C.sub), style: ts(17, weight: w700, color: C.ink))),
      );
}
