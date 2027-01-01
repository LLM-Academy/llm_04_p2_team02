import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../domain/result.dart';
import '../../domain/tile_layout.dart';
import '../common.dart';
import '../theme.dart';

/// 추천 순서. 위는 메인화면 미리 보기, 아래는 순서와 비율.
/// 순서는 점수로 계산한 것이라 화면에 AI가 추천했다고 적지 않습니다.
class PriorityStep extends StatelessWidget {
  const PriorityStep({super.key, required this.result, required this.onToggle, required this.onReset});
  final Result result;
  final void Function(String field, bool on) onToggle;
  final VoidCallback onReset;

  @override
  Widget build(BuildContext context) {
    final rank = result.rank, top = rank.first.percent;
    final byField = {for (final x in rank) x.field: x};
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const SizedBox(height: 18),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(20)),
        child: Row(children: [
          ExcludeSemantics(child: _Preview(result.plan(result.large ? 4 : 6, top: 'today'), width: MediaQuery.sizeOf(context).width < 340 ? 92 : 126)),
          const SizedBox(width: 18),
          Expanded(
            child: Semantics(
              liveRegion: true,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Words('메인화면 미리 보기', style: ts(14, color: C.sub)),
                const SizedBox(height: 4),
                Words(infoOf(rank.first.field).name, style: ts(20, weight: w700, height: 1.35, color: C.ink)),
                Words('분야 중에서 가장 크게 보여요', style: ts(15, color: C.ink)),
                if (rank.any((x) => x.picked))
                  Tappable(
                    onTap: onReset,
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 44),
                      alignment: Alignment.centerLeft,
                      child: Words('추천대로 되돌리기', style: ts(14.5, weight: w600, color: C.ink).copyWith(decoration: TextDecoration.underline)),
                    ),
                  ),
              ]),
            ),
          ),
        ]),
      ),
      const SizedBox(height: 6),
      for (final (i, r) in result.recommended.indexed)
        Padding(padding: const EdgeInsets.only(top: 8), child: _Row(index: i + 1, item: byField[r.field]!, part: byField[r.field]!.percent / top, onTap: () => onToggle(r.field, !r.picked))),
    ]);
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.index, required this.item, required this.part, required this.onTap});
  final int index;
  final Ranked item;
  final double part;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final info = infoOf(item.field), on = item.picked;
    return Semantics(
      checked: on,
      child: Material(
        color: on ? C.picked : C.card,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1)),
        child: InkWell(
          onTap: onTap,
          child: Column(children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 9, 12, 7),
              child: Row(children: [
                SizedBox(width: 16, child: Words('$index', textAlign: TextAlign.center, style: ts(16, weight: w700, color: C.sub))),
                const SizedBox(width: 9),
                IconTile(info.icon, color: info.card, size: 38),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Words(info.name, style: ts(16.5, weight: w600, height: 1.3, color: C.ink)),
                    Words(item.why, style: ts(14, height: 1.35, color: C.sub)),
                  ]),
                ),
                const SizedBox(width: 8),
                Words('${item.percent}%', style: ts(16, weight: w700, color: C.ink)),
                const SizedBox(width: 9),
                LineIcon('star', size: 26, stroke: 1.6, color: on ? C.strong : C.boxLine, fill: on),
              ]),
            ),
            Align(
              alignment: Alignment.centerLeft,
              child: LayoutBuilder(
                builder: (_, box) => AnimatedContainer(
                    duration: const Duration(milliseconds: 280), curve: Curves.easeOutCubic, height: 4, width: box.maxWidth * part, color: info.card),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

/// 메인화면 타일을 작게 그린 그림.
class _Preview extends StatelessWidget {
  const _Preview(this.plan, {required this.width});
  final HomePlan plan;
  final double width;

  @override
  Widget build(BuildContext context) {
    final u = width / plan.cols, h = min((plan.cols == 4 ? 18.0 : 16.0) * width / 126, 168 / plan.rows);
    return SizedBox(
      width: width,
      height: plan.rows * h,
      child: Stack(children: [
        for (final t in plan.tiles)
          AnimatedPositioned(
            key: ValueKey(t.key),
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeOutCubic,
            left: (t.cell.$1 - 1) * u,
            top: (t.cell.$2 - 1) * h,
            width: t.cell.$3 * u - 2,
            height: t.cell.$4 * h - 2,
            child: Container(
              alignment: Alignment.center,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(5),
                color: t.key == 'chat' ? C.strong : fieldInfo.containsKey(t.key) && t.kind != TileKind.flat ? infoOf(t.key).card : C.gray,
              ),
              child: fieldInfo.containsKey(t.key) && t.kind != TileKind.flat
                  ? LineIcon(infoOf(t.key).icon, size: t.kind == TileKind.field && t.cell.$3 > 2 && t.cell.$4 > 1 ? 22 : 12, stroke: 1.5, color: C.ink)
                  : null,
            ),
          ),
      ]),
    );
  }
}
