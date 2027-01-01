import 'package:material_ui/material_ui.dart';

import '../../domain/progress.dart';
import '../../domain/review.dart';
import '../../domain/support.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../otter.dart';
import '../review/pick_page.dart';
import '../theme.dart';
import 'compare_page.dart';
import 'plan_item_page.dart';
import 'rows.dart';

/// 내 계획: 진행 중인 지원의 목록. 누르면 그 지원의 다음 할 일이 나옵니다.
class PlanPage extends StatelessWidget {
  const PlanPage({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, z = r.large ? 1.1 : 1.0;
    final active = state.active, later = state.later, got = state.received, hidden = state.hidden;
    final asking = {for (final (x, _) in state.questions) x.id};
    final ask = [for (final e in active) if (asking.contains(e.$1.id)) e], rest = [for (final e in active) if (!asking.contains(e.$1.id)) e];
    final clash = conflictsIn([for (final (x, _) in active) x]);
    Widget box(List<(Support, Progress)> list) => RowBox([for (final (x, p) in list) _PlanRow(x, p, key: ValueKey('plan-${x.id}'), z: z)]);
    void open(String id) => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => PlanItemPage(id)));

    return DetailFrame(
      color: C.top,
      z: z,
      title: '내 계획',
      otter: Otter.paper,
      subtitle: active.isEmpty ? '진행 중인 지원이 없어요' : '진행 중인 지원 ${active.length}건${asking.isEmpty ? '' : ' · 오늘 확인할 것 ${asking.length}건'}',
      bottom: active.isEmpty
          ? BigButton('지원 담기', onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const PickPage(fixing: true))))
          : null,
      children: [
        if (clash.isNotEmpty) ...[ClashBox(title: '함께 받을 수 없어요', items: [for (final (a, b) in clash) conflictText(a, b)], pairs: clash, z: z), const SizedBox(height: 12)],
        if (ask.isNotEmpty) Section('오늘 확인할 것', boxed: true, z: z, children: [box(ask)]),
        if (rest.isNotEmpty) ask.isEmpty ? Padding(padding: const EdgeInsets.only(bottom: 22), child: box(rest)) : Section('진행 중', boxed: true, z: z, children: [box(rest)]),
        if (hidden.isNotEmpty)
          Section('지금 목록에 없는 지원 ${hidden.length}건', boxed: true, z: z, children: [
            RowBox([for (final h in hidden) LineRow(h.name, value: h.progress.stage.text, z: z, onTap: () => open(h.id))]),
          ]),
        if (later.isNotEmpty) Section('다음에 알려드릴 지원', boxed: true, z: z, children: [box(later)]),
        if (got.isNotEmpty) Section('받은 지원 ${got.length}건', boxed: true, z: z, children: [box(got)]),
        Words('준비할 서류와 최종 자격은 공식 안내와 담당 기관에서 확인하세요.', style: ts(14, color: C.sub, z: z)),
      ],
    );
  }
}

/// 목록의 한 줄: 지원 이름과, 오늘 물어볼 것이나 지금 단계.
class _PlanRow extends StatelessWidget {
  const _PlanRow(this.item, this.progress, {super.key, required this.z});
  final Support item;
  final Progress progress;
  final double z;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), x = item, p = progress, info = infoOf(x.field), kind = state.questionFor(x);
    final changed = state.changesOf(x, after: p).isNotEmpty;
    return Tappable(
      onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => PlanItemPage(x.id))),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
        child: Row(children: [
          IconTile(x.icon, color: info.card, size: 42 * z),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words(x.name, tail: x.who, tailStyle: ts(14, weight: w600, color: info.deep), style: ts(16.5, weight: w700, height: 1.35, z: z)),
              Words(kind != null ? questionText(kind, x, p, state.result!.today) : planLine(x, p, state.result!.today),
                  maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(14.5, height: 1.4, weight: kind != null ? w600 : FontWeight.w400, color: kind != null ? C.amber : C.sub, z: z)),
              if (changed) Words('담은 뒤에 내용이 바뀌었어요', style: ts(14, weight: w600, color: C.blue, z: z)),
            ]),
          ),
          const SizedBox(width: 6),
          const LineIcon('next', size: 18, color: C.sub),
        ]),
      ),
    );
  }
}
