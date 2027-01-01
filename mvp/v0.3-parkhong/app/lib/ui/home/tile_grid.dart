import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../domain/tile_layout.dart';
import '../../state/app_state.dart';
import '../../state/brief.dart';
import '../detail/field_page.dart';
import '../detail/item_page.dart';
import '../detail/plan_page.dart';
import '../links.dart';
import '../common.dart';
import '../screen.dart';
import '../theme.dart';
import 'tiles.dart';

const _gap = 8.0;

/// 메인화면의 타일 판. 중요한 분야일수록 크게 놓입니다.
class TileGrid extends StatefulWidget {
  const TileGrid({super.key, required this.z});
  final double z;

  @override
  State<TileGrid> createState() => _TileGridState();
}

class _TileGridState extends State<TileGrid> {
  /// 펼친 묶음과, 설명을 보이는 중인 타일.
  String? _open, _peek;
  final _panel = GlobalKey();

  Future<void> _tap(AppState state, TileSpec t) async {
    final key = t.key, tap = tapOf(state, t);
    if (tap == TileTap.peek && _peek != key) {
      return setState(() {
        _peek = key;
        _open = null;
      });
    }
    if (key == 'chat') {
      openLink(context, chatUrl);
      return;
    }
    if (key == 'today') return _go(ItemPage(state.todayPick!.item.id));
    if (tap == TileTap.expand) {
      setState(() {
        _open = _open == key ? null : key;
        _peek = null;
      });
      if (_open != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          final panel = _panel.currentContext;
          if (panel != null) {
            Scrollable.ensureVisible(panel, alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd, duration: const Duration(milliseconds: 240));
          }
        });
      }
      return;
    }
    final r = state.result!, items = r.inField(key);
    if (t.kind == TileKind.field && key != 'culture' && items.length == 1 && r.todosOf(key).isEmpty) return _go(ItemPage(items.single.id));
    _go(switch (key) { 'due' => const EndingPage(), 'plan' => const PlanPage(), _ => FieldPage(key) });
  }

  Future<void> _go(Widget page) async {
    await Navigator.push(context, MaterialPageRoute<void>(builder: (_) => page));
    if (mounted) setState(() => _peek = null); // 돌아오면 다시 앞면
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, low = Screen.of(context).low;
    final still = MediaQuery.disableAnimationsOf(context);
    final duration = still ? Duration.zero : const Duration(milliseconds: 280);
    return LayoutBuilder(builder: (context, box) {
      final width = box.maxWidth, scale = MediaQuery.textScalerOf(context).scale(16) / 16;
      final cols = r.large || width < 310 || scale > 1.25 ? 4 : 6; // 글자가 큰 화면과 아주 좁은 화면은 4칸
      final plan = r.plan(cols, choice: state.fieldChoice, top: topTile(state), picked: [for (final (x, _) in state.active) x]);

      // 눕힌 폰에서는 판을 양옆으로 나눕니다.
      final half = low ? _halfRow(plan) : 0, sides = half > 0 ? 2 : 1, sideWidth = (width - _gap * (sides - 1)) / sides;
      int sideOf(TileSpec t) => half > 0 && t.cell.$2 > half ? 1 : 0;
      int rowOf(TileSpec t) => t.cell.$2 - (sideOf(t) == 1 ? half : 0);
      final rows = [if (half > 0) half, plan.rows - half];

      // 한 칸의 크기: 폭은 화면에 맞추고, 높이는 화면에 남는 만큼 채웁니다. 너무 납작하거나 길쭉해지면 멈춥니다.
      final u = (sideWidth - _gap * (cols - 1)) / cols, most = rows.reduce(max);
      final least = cols == 6 ? 50.0 * max(1, scale) : 66.0 * widget.z * max(1, scale / 1.15);
      final tallest = max(least, u * (cols == 6 ? 1.8 : 1.2));
      final h = ((box.minHeight + _gap) / most - _gap).clamp(least, tallest);
      // 양옆으로 나눴을 때 줄이 적은 쪽은 칸을 더 높여서 아래를 맞춥니다.
      final heights = [for (final n in rows) ((most * (h + _gap)) / n - _gap).clamp(h, tallest * 1.4)];
      double heightOf(TileSpec t) => heights[sideOf(t)];
      // 타일이 커지면 글자와 그림도 함께 키웁니다.
      final z = widget.z * min(cols == 6 ? u / 54.6 : u / (70 * widget.z), h / (cols == 6 ? 62 : 66 * widget.z)).clamp(1.0, 1.6);

      final open = plan.tiles.where((t) => t.key == _open && t.kind == TileKind.field).firstOrNull;
      var cut = 1000, panelHeight = 0.0, kidCols = 3;
      final kidHeight = 104 * z * max(1.0, scale), openSide = open == null ? 0 : sideOf(open);
      if (open != null) {
        final beside = [for (final t in plan.tiles) if (sideOf(t) == openSide) t];
        cut = rowOf(open) + open.cell.$4;
        // 옆의 큰 타일을 가르지 않는 줄까지 내려서 펼침
        while (beside.any((t) => rowOf(t) < cut && rowOf(t) + t.cell.$4 > cut)) {
          cut++;
        }
        final n = r.inField(open.key).length;
        kidCols = r.large || n == 2 || n == 4 ? 2 : 3;
        final lines = (n / kidCols).ceil();
        panelHeight = 12 + 40 * z + lines * kidHeight + (lines - 1) * _gap + 12;
      }
      final extra = open == null ? 0.0 : panelHeight + _gap;
      double top(TileSpec t) => (rowOf(t) - 1) * (heightOf(t) + _gap) + (sideOf(t) == openSide && rowOf(t) >= cut ? extra : 0);
      double left(int side) => side * (sideWidth + _gap);

      return AnimatedContainer(
        duration: duration,
        curve: Curves.easeOutCubic,
        height: [for (final (i, n) in rows.indexed) n * (heights[i] + _gap) - _gap + (open != null && i == openSide ? extra : 0)].reduce(max),
        child: Stack(clipBehavior: Clip.none, children: [
          for (final t in plan.tiles)
            AnimatedPositioned(
              key: ValueKey(t.key),
              duration: duration,
              curve: Curves.easeOutCubic,
              left: left(sideOf(t)) + (t.cell.$1 - 1) * (u + _gap),
              top: top(t),
              width: t.cell.$3 * (u + _gap) - _gap,
              height: t.cell.$4 * (heightOf(t) + _gap) - _gap,
              child: AnimatedOpacity(
                duration: duration,
                opacity: open == null || open.key == t.key ? 1 : .75, // 더 흐리면 글을 읽기 어렵습니다.
                child: _tile(state, t, z, still),
              ),
            ),
          if (open != null)
            Positioned(
              left: left(openSide),
              width: sideWidth,
              top: (cut - 1) * (heights[openSide] + _gap),
              height: panelHeight,
              child: _panelOf(state, open.key, kidCols, kidHeight, z),
            ),
        ]),
      );
    });
  }

  /// 어떤 타일도 가르지 않으면서 위아래가 가장 비슷해지는 줄. 나눌 수 없으면 0.
  static int _halfRow(HomePlan plan) {
    var best = 0;
    for (var row = 1; row < plan.rows; row++) {
      if (plan.tiles.any((t) => t.cell.$2 <= row && t.cell.$2 + t.cell.$4 - 1 > row)) continue;
      if (best == 0 || max(row, plan.rows - row) < max(best, plan.rows - best)) best = row;
    }
    return best;
  }

  Widget _tile(AppState state, TileSpec t, double z, bool still) {
    final (background, foreground) = tileColors(t);
    final tap = tapOf(state, t), peeked = _peek == t.key && tap == TileTap.peek;
    final face = DefaultTextStyle.merge(
      key: ValueKey(peeked),
      style: TextStyle(color: foreground),
      child: TileFace(t, state: state, z: z, peeked: peeked, expanded: _open == t.key),
    );
    return Semantics(
      button: true,
      container: true,
      excludeSemantics: true,
      liveRegion: peeked,
      label: peeked ? peekLabel(state, t) : tileLabel(state, t),
      hint: tap == TileTap.peek ? (peeked ? '한 번 더 누르면 이동해요' : '누르면 설명이 나와요') : null,
      expanded: tap == TileTap.expand ? _open == t.key : null,
      onTap: () => _tap(state, t),
      child: Material(
        key: ValueKey('tile-${t.key}'),
        color: background,
        borderRadius: BorderRadius.circular(18),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _tap(state, t),
          child: tap == TileTap.peek && !still
              ? AnimatedSwitcher(
                  duration: const Duration(milliseconds: 260),
                  transitionBuilder: (child, a) => AnimatedBuilder(
                    animation: a,
                    builder: (_, child) => Opacity(
                      opacity: a.value,
                      child: Transform(
                          alignment: Alignment.center,
                          transform: Matrix4.identity()
                            ..setEntry(3, 2, .001)
                            ..rotateX((1 - a.value) * -1.2),
                          child: child),
                    ),
                    child: child,
                  ),
                  layoutBuilder: (current, previous) => Stack(fit: StackFit.expand, children: [...previous, ?current]),
                  child: face,
                )
              : SizedBox.expand(child: face),
        ),
      ),
    );
  }

  Widget _panelOf(AppState state, String field, int cols, double kidHeight, double z) {
    final items = state.result!.inField(field), info = infoOf(field);
    return Container(
      key: _panel,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Color.lerp(info.card, C.card, .62), borderRadius: BorderRadius.circular(20)),
      child: Column(children: [
        SizedBox(
          height: 40 * z,
          child: Row(children: [
            Expanded(child: Words('${info.name} ${items.length}건', style: ts(16, weight: w700, z: z))),
            TextButton(onPressed: () => setState(() => _open = null), child: Words('접기', style: ts(14.5, weight: w600, color: C.ink, z: z))),
          ]),
        ),
        for (var i = 0; i < items.length; i += cols) ...[
          if (i > 0) const SizedBox(height: _gap),
          SizedBox(
            height: kidHeight,
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (var j = i; j < i + cols; j++) ...[
                if (j > i) const SizedBox(width: _gap),
                Expanded(child: j < items.length ? KidTile(items[j], color: info.card, z: z, onTap: () => _go(ItemPage(items[j].id))) : const SizedBox()),
              ],
            ]),
          ),
        ],
      ]),
    );
  }
}
