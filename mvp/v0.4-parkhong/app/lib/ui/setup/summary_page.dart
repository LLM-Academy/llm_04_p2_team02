import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/household.dart';
import '../../domain/result.dart';
import '../../domain/steps.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../screen.dart';
import '../theme.dart';
import 'controls.dart';
import 'setup_page.dart';

/// 내 조건. 지금까지 고른 답을 모아 보고 하나씩 바꿉니다.
class SummaryPage extends StatefulWidget {
  const SummaryPage({super.key});

  static Route<void> route() => MaterialPageRoute(builder: (_) => const SummaryPage());

  @override
  State<SummaryPage> createState() => _SummaryPageState();
}

class _SummaryPageState extends State<SummaryPage> {
  late Answers a = AppScope.read(context).answers.copy();

  Future<void> _fix(SetupStep step) async {
    SetupStep? next = step;
    // 하나를 바꿔서 새로 물을 것이 생기면 그 화면까지 이어서 엽니다.
    while (next != null) {
      final changed = await Navigator.push(context, SetupPage.route(next, draft: a));
      if (changed == null || !mounted) return;
      setState(() => a = changed);
      next = firstMissing(a);
    }
    if (!mounted) return;
    AppScope.read(context)
      ..answers = a.copy()
      ..apply();
  }

  void _done() {
    final left = firstMissing(a);
    left == null ? Navigator.popUntil(context, (route) => route.isFirst) : _fix(left);
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), complete = firstMissing(a) == null;
    final need = complete ? householdNeed(Result(a, state.catalog, state.clock())) : null;
    final more = [for (final s in SetupStep.values) if (s.offered(a)) s, if (need != null && (need.apart || need.percents.isNotEmpty)) SetupStep.household];
    return PageFrame(
      body: SafeArea(
        child: SplitFrame(
          top: const Align(alignment: Alignment.centerLeft, child: BackLink('뒤로')),
          title: [
            Semantics(header: true, child: Words('내 조건', style: ts(27, weight: w700, height: 1.38, color: C.ink))),
            const SizedBox(height: 8),
            Words('눌러서 바꿀 수 있어요.', style: ts(15.5, color: C.sub)),
          ],
          bottom: BigButton(complete ? '메인화면 보기' : '남은 질문에 답하기', onTap: _done),
          children: [
            const SizedBox(height: 20),
            for (final s in flowSteps.skip(1))
              if (s == SetupStep.priority) ...[
                if (complete) _row(s, priorityText(Result(a, state.catalog, state.clock()), (f) => infoOf(f).name), last: true),
              ] else
                _row(s, s.value(a), empty: s.missing(a).isNotEmpty || s.optional && s.value(a).isEmpty),
            if (more.isNotEmpty) ...[
              const SizedBox(height: 22),
              Semantics(header: true, child: Words('더 알려 주면 정확해져요', style: ts(16, weight: w700, color: C.ink))),
              const SizedBox(height: 14),
              for (final s in more) _row(s, s.value(a), empty: s.value(a).isEmpty, last: s == more.last),
            ],
            const SizedBox(height: 16),
            Words(state.privacy, style: ts(14, color: C.sub)),
          ],
        ),
      ),
    );
  }

  Widget _row(SetupStep s, String value, {bool empty = false, bool last = false}) => Stack(children: [
        if (!last) const Positioned(left: 12, top: 24, bottom: 0, width: 3, child: CustomPaint(painter: DashPainter(Axis.vertical))),
        Padding(
          padding: const EdgeInsets.only(left: 42, bottom: 8),
          child: Tappable(
            onTap: () => _fix(s),
            color: C.card,
            radius: 18,
            child: Container(
              constraints: const BoxConstraints(minHeight: 56),
              padding: const EdgeInsets.fromLTRB(15, 8, 10, 8),
              child: Row(children: [
                SizedBox(width: 78, child: Words(s.label, style: ts(14, color: C.sub, height: 1.3))),
                const SizedBox(width: 8),
                Expanded(
                    child: Words(value.isEmpty ? (flowSteps.contains(s) && !s.optional ? '아직 안 골랐어요' : '안 골라도 돼요') : value,
                        style: ts(16, height: 1.35, weight: empty ? FontWeight.w400 : w600, color: empty ? C.sub : C.ink))),
                const LineIcon('next', size: 18, color: C.sub),
              ]),
            ),
          ),
        ),
        Positioned(
          left: 0,
          top: 14,
          child: ExcludeSemantics(
            child: Container(
              width: 27,
              height: 27,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: empty ? C.paper : C.strong, shape: BoxShape.circle, border: empty ? Border.all(color: C.dash, width: 2) : null),
              child: LineIcon(empty ? 'plus' : 'check', size: 15, stroke: empty ? 2.4 : 3.2, color: empty ? C.ink : C.onStrong),
            ),
          ),
        ),
      ]);
}
