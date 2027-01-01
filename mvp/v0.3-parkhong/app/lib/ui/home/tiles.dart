import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/daily.dart';
import '../../domain/progress.dart';
import '../../domain/support.dart';
import '../../domain/tile_layout.dart';
import '../../domain/util.dart';
import '../../state/app_state.dart';
import '../../state/brief.dart';
import '../common.dart';
import '../otter.dart';
import '../shrink_to_fit.dart';
import '../theme.dart';

/// 그 자리에서 펼치는 가장 많은 수. 이보다 많으면 분야 화면에서 봅니다.
const _panelMax = 9;

/// 그 자리에서 펼쳐 볼 묶음인지. 아니면 눌렀을 때 바로 이동합니다.
bool canExpand(AppState state, String field) {
  final r = state.result!;
  return !const ['plan', 'today', 'culture'].contains(field) && r.todosOf(field).isEmpty && r.inField(field).length > 1 && r.inField(field).length <= _panelMax;
}

bool isBig(TileSpec t) => t.kind == TileKind.field && t.cell.$3 > 2 && t.cell.$4 > 2;

/// 타일을 누르면 생기는 일. 타일에 그리는 표시도 여기서 정하므로 표시와 동작이 어긋나지 않습니다.
enum TileTap {
  /// `>` 누르면 설명이 나오고, 한 번 더 누르면 이동합니다.
  peek,

  /// `∨` 누르면 바로 밑에 펼쳐집니다.
  expand,

  /// 표시 없음. 누르면 바로 이동합니다.
  go,
}

TileTap tapOf(AppState state, TileSpec t) {
  if (t.key == 'due') return TileTap.peek;
  if (t.kind != TileKind.field) return TileTap.go;
  if (!isBig(t) && canExpand(state, t.key)) return TileTap.expand;
  return t.cell.$3 > 2 && t.cell.$4 > 1 ? TileTap.peek : TileTap.go; // 설명이 들어갈 자리가 없는 작은 타일은 바로 이동
}

/// 타일 한 칸의 모습. 자리와 크기는 [TileSpec.cell]에 따라 정해집니다.
class TileFace extends StatelessWidget {
  const TileFace(this.tile, {super.key, required this.state, required this.z, this.peeked = false, this.expanded = false});
  final TileSpec tile;
  final AppState state;
  final double z;
  final bool peeked, expanded;

  @override
  Widget build(BuildContext context) {
    final (_, _, w, h) = tile.cell;
    return switch (tile.kind) {
      TileKind.tool => _tool(h),
      TileKind.flat => _flat(),
      TileKind.field when peeked => _back(w, h),
      TileKind.field when isBig(tile) => _front(w, h),
      TileKind.field when h == 1 => _strip(w),
      TileKind.field when w > 2 => _middle(),
      TileKind.field => _pack(h),
    };
  }

  Widget _next([double size = 18]) => LineIcon('next', size: size, stroke: 2.2);
  Widget get _mark => switch (tapOf(state, tile)) {
        TileTap.peek => _next(16),
        TileTap.expand => RotatedBox(quarterTurns: expanded ? 2 : 0, child: LineIcon('down', size: 16 * z, stroke: 2.2)),
        TileTap.go => const SizedBox(),
      };

  String get _count {
    if (tile.key == 'plan') return '${state.active.length}건';
    if (tile.key == 'today') return '';
    final r = state.result!, n = r.inField(tile.key).length, todos = r.todosOf(tile.key);
    if (todos.isNotEmpty) return '할 일 ${[for (var i = 0; i < todos.length; i++) if (!state.isDone(i)) i].length}';
    if (tile.key == 'culture') return '$n개';
    // 나눠 적은 묶음이 전부가 아니면 나머지가 더 있다고 알립니다.
    final split = briefOf(state, tile.key).split;
    return split.isNotEmpty && split.fold<int>(0, (sum, e) => sum + e.$2.length) < n ? '모두 $n건' : '$n건';
  }

  // ── 기능 타일 ──
  Widget _tool(int h) {
    if (tile.key == 'chat') {
      return Padding(
        padding: EdgeInsets.symmetric(horizontal: 12, vertical: h == 1 ? 6 : 10),
        child: Center(child: FittedBox(fit: BoxFit.scaleDown, child: OtterTalk(h == 1 ? '채팅으로 물어보기' : '채팅으로\n물어보기', size: (h == 1 ? 36 : 50) * z, z: z))),
      );
    }
    final sub = Words('행사 ${state.result!.culture.length}개', style: ts(14, height: 1.35, z: z)), name = Words('문화', style: ts(16, weight: w700, height: 1.3, z: z));
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: h == 1 ? 12 : 14),
      child: Row(children: [
        IconTile('ticket', size: (h == 1 ? 34 : 44) * z),
        const SizedBox(width: 11),
        Expanded(
          child: h == 1
              ? _fit(Row(mainAxisSize: MainAxisSize.min, children: [name, const SizedBox(width: 9), sub]))
              : LayoutBuilder(builder: (context, box) {
                  // 납작한 자리에서 커지는 동안에는 두 줄이 들어가지 않을 수 있습니다.
                  final both = box.maxHeight >= MediaQuery.textScalerOf(context).scale(16 * 1.3 + 14 * 1.35) * z + 2;
                  return Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [_fit(name), if (both) _fit(sub)]);
                }),
        ),
      ]),
    );
  }

  // ── 납작한 타일 ──
  Widget _flat() {
    final r = state.result!;
    if (tile.key == 'due') {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14),
        child: Row(children: [
          DayPill(addDays(r.today, r.daysLeft), z: z),
          const SizedBox(width: 11),
          if (peeked)
            Expanded(child: Words([for (final x in r.ending) x.short].join(', '), maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(14, weight: w600, height: 1.3, z: z)))
          else
            Expanded(child: _fit(Words(r.endingSameDay ? '끝나는 지원 ${r.ending.length}건' : '곧 끝나는 지원 ${r.ending.length}건', style: ts(16, weight: w700, height: 1.25, z: z)))),
          const SizedBox(width: 8),
          Words(peeked ? '모두 보기' : r.daysLeft == 0 ? '오늘' : 'D-${r.daysLeft}', style: ts(peeked ? 15 : 17, weight: w700, height: 1.1, z: z)),
          const SizedBox(width: 2),
          _next(),
        ]),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Row(children: [
        IconTile(infoOf(tile.key).icon, color: infoOf(tile.key).card, size: 34 * z),
        const SizedBox(width: 10),
        Expanded(
          child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
            _fit(Words(infoOf(tile.key).name, style: ts(15, weight: w600, height: 1.3, z: z))),
            _fit(Words(otherText(state, tile.key), style: ts(14, height: 1.3, color: C.sub, z: z))),
          ]),
        ),
      ]),
    );
  }

  // ── 분야 타일 ──

  /// 타일에 무엇이 들었는지 보여줄 그림. 지원이 여럿이면 하나씩, 할 일이나 행사는 분야 그림 하나.
  List<String> get _icons {
    final r = state.result!, key = tile.key;
    if (key == 'plan') return [for (final (x, _) in _planItems) x.icon];
    if (key == 'today') return [state.todayPick!.item.icon];
    final list = r.inField(key);
    return key == 'culture' || list.isEmpty || r.todosOf(key).isNotEmpty ? [infoOf(key).icon] : [for (final x in list) x.icon];
  }

  /// 내 계획에 보일 차례: 오늘 확인할 것, 지금 할 것, 나머지.
  List<(Support, Progress)> get _planItems {
    final all = [...state.questions, ...state.active], seen = <String>{};
    final list = [for (final e in all) if (seen.add(e.$1.id)) e];
    if (state.questions.isNotEmpty || list.length < 2) return list;
    final next = nextUp(list);
    return [next, for (final e in list) if (e.$1.id != next.$1.id) e];
  }

  Widget _strip(int w) {
    final info = infoOf(tile.key), icons = _icons, n = icons.length > 4 ? 4 : icons.length;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Row(children: [
        if (w > 3 && n > 1) SizedBox(width: (34.0 * n - 4) * z, height: 30 * z, child: _dots(icons, 4, cols: n, size: 30, gap: 4)) else IconTile(icons.length == 1 ? icons.single : info.icon, size: 34 * z),
        const SizedBox(width: 10),
        Expanded(child: _fit(Words(info.name, style: ts(15, weight: w600, z: z)))),
        Words(_count, style: ts(15, weight: w700, z: z)),
        const SizedBox(width: 2),
        _mark,
      ]),
    );
  }

  /// 가로로 긴 타일: 왼쪽은 그림, 오른쪽은 핵심.
  Widget _middle() {
    final info = infoOf(tile.key), b = briefOf(state, tile.key), icons = _icons, one = icons.length == 1;
    return Padding(
      padding: EdgeInsets.fromLTRB(12, 11 * z, 12, 9 * z),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Expanded(
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(width: (one ? 44 : 70) * z, child: _dots(icons, 4, size: one ? 44 : 32, first: tile.key == 'plan')),
            const SizedBox(width: 11),
            Expanded(
              child: LayoutBuilder(builder: (context, box) {
                final split = b.split.isNotEmpty && (b.value.isEmpty || box.maxWidth > 120 * z); // 좁으면 묶음을 나누지 않고 한 줄로
                final small = ts(14, height: 1.35, z: z), big = ts(17, weight: w700, height: 1.3, spacing: -.3, z: z);
                // 낮은 타일에서는 글이 너무 작아지지 않게 설명을 줄이거나 뺍니다.
                final label = split ? (_linesOf(context, b.label, small, box.maxWidth) * 19 * z + 2 + b.split.length * 22.5 * z <= box.maxHeight ? b.label : '') : _labelFor(context, b, box.maxWidth, box.maxHeight - 2, small, big);
                return _shrink([
                  if (label.isNotEmpty) ...[Words(label, style: small), const SizedBox(height: 2)],
                  if (!split)
                    Words(b.value, maxLines: 3, overflow: TextOverflow.ellipsis, style: big)
                  else
                    for (final (k, l) in b.split)
                      Row(children: [
                        Expanded(child: Words(k, style: ts(16.5, weight: w700, height: 1.35, z: z))),
                        Words('${l.length}건', style: ts(16.5, weight: w700, height: 1.35, z: z)),
                      ]),
                ]);
              }),
            ),
          ]),
        ),
        const SizedBox(height: 6),
        Row(children: [
          Expanded(child: _fit(Words(info.name, style: ts(14.5, weight: w600, height: 1.25, z: z)))),
          Words(_count, style: ts(14.5, height: 1.25, z: z)),
          const SizedBox(width: 2),
          _mark,
        ]),
      ]),
    );
  }

  /// 좁은 타일: 위에는 지원마다 동그라미, 아래에는 건수와 이름.
  Widget _pack(int h) {
    final r = state.result!, list = r.inField(tile.key), info = infoOf(tile.key), icons = _icons, tall = h > 2;
    final single = list.length == 1 && r.todosOf(tile.key).isEmpty, many = icons.length > 1;
    return Padding(
      padding: EdgeInsets.all(tall ? 12 : 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Expanded(child: _dots(icons, 4, size: many ? 36 : 42)),
        const SizedBox(height: 4),
        if (tall && many) _fit(Words('${list.length}', style: ts(24, weight: w700, height: 1.25, z: z))),
        Row(children: [
          Expanded(child: _fit(Words(single ? list.single.short : info.name, style: ts(14.5, weight: w600, height: 1.25, spacing: -.2, z: z)))),
          if (!single && !(tall && many)) ...[const SizedBox(width: 3), Words(many ? '${list.length}' : _count, style: ts(14.5, weight: w600, height: 1.25, z: z))],
          if (many) _mark,
        ]),
      ]),
    );
  }

  /// 지원 하나마다 동그라미 하나. [max]보다 많으면 마지막에 나머지 수를 적습니다. 자리가 모자라면 함께 작아집니다.
  /// [first]이면 첫 동그라미만 진하게 해서 다음 할 일임을 보여줍니다.
  Widget _dots(List<String> icons, int max, {int cols = 2, double size = 36, double gap = 6, bool first = false}) {
    final shown = icons.length > max ? icons.sublist(0, max - 1) : icons, rest = icons.length - shown.length, d = size * z;
    final cells = [
      for (final (i, name) in shown.indexed) IconTile(name, size: d, color: first && i == 0 ? C.strong : C.card),
      if (rest > 0)
        Container(
          width: d,
          height: d,
          alignment: Alignment.center,
          decoration: const BoxDecoration(color: Color(0x73fffdf7), shape: BoxShape.circle),
          child: FittedBox(fit: BoxFit.scaleDown, child: Words('+$rest', style: ts(14, weight: w700, height: 1.1, z: z))),
        ),
    ];
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.topLeft,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        for (var i = 0; i < cells.length; i += cols) ...[
          if (i > 0) SizedBox(height: gap),
          Row(mainAxisSize: MainAxisSize.min, children: [
            for (var j = i; j < i + cols && j < cells.length; j++) ...[if (j > i) SizedBox(width: gap), cells[j]],
          ]),
        ],
      ]),
    );
  }

  /// 큰 타일의 앞면. 오늘의 추천과 내 계획에는 수달이 서 있고, 분야에는 동그라미와 이름이 위에 있습니다.
  Widget _front(int w, int h) {
    final info = infoOf(tile.key), b = briefOf(state, tile.key), icons = _icons;
    final top = const ['plan', 'today'].contains(tile.key), cells = tile.key == 'plan' && icons.length > 1;
    final xl = h > 4, small = w < 4, up = xl ? 1.15 : small ? .88 : 1.0, pad = small ? 13.0 : 16.0;
    return LayoutBuilder(builder: (context, box) {
      final room = box.maxHeight - pad * 2, scale = MediaQuery.textScalerOf(context).scale(16) / 16;
      // 수달은 글이 들어갈 자리를 먼저 남기고 남는 만큼만 큽니다. 넓은 타일에서는 글 오른쪽에, 자리가 없으면 그 지원의 그림을 대신 둡니다.
      final wide = top && box.maxWidth > 300 * z * scale;
      final big = ts((top ? 22 : 19) * up, weight: w700, height: 1.32, spacing: -.4, z: z), lines = !top ? 1 : _linesOf(context, b.value, big, box.maxWidth - pad * 2);
      final otter = !top ? 0.0 : min(wide ? room * .8 : room - (cells ? 124 : 88) * z * scale - (lines - 1) * big.fontSize! * 1.32 * scale, min(box.maxWidth * .46, (xl ? 190 : 112) * z)), stands = otter >= 50;
      final pose = tile.key == 'plan' ? Otter.paper : Otter.look;
      final name = _fit(Words(info.name, style: ts(16.5 * up, weight: w700, height: 1.25, z: z)));
      final small14 = ts(14 * (xl ? 1.1 : 1), height: 1.35, z: z);
      // 머리(동그라미와 이름), 아래 줄, 진행 막대를 뺀 자리에 들어갈 때만 설명을 둡니다.
      final label = top
          ? ''
          : b.split.isEmpty
              ? _labelFor(context, b, box.maxWidth - pad * 2, room - (36 + 20) * z - 15 - (b.marks.isEmpty ? 0 : 15), small14, big)
              : (room > 160 * z * scale ? b.label : '');
      final face = Padding(
        padding: EdgeInsets.fromLTRB(pad, pad, pad + (wide && stands ? otter * pose.ratio + 8 : 0), pad),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (!top) ...[
            Row(children: [IconTile(icons.length == 1 ? icons.single : info.icon, size: 36 * z), const SizedBox(width: 10), Expanded(child: name)]),
            const SizedBox(height: 9),
          ],
          Expanded(
            child: _shrink([
              if (top) Align(alignment: Alignment.centerLeft, child: Pill(b.label, icon: stands ? icons.first : null, z: z)) else if (label.isNotEmpty) Words(label, style: small14),
              if (b.split.isEmpty) ...[
                SizedBox(height: top ? 8 : 2),
                Words(b.value, style: big),
              ] else ...[
                const SizedBox(height: 4),
                for (final (i, (k, list)) in b.split.indexed)
                  Container(
                    padding: EdgeInsets.symmetric(vertical: (xl ? 9 : room < 150 * z ? 2.5 : 5) * z),
                    decoration: i == 0 ? null : const BoxDecoration(border: Border(top: BorderSide(color: Color(0x2e1b1a1f)))),
                    child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                      Flexible(child: Words(k, style: ts(19 * up, weight: w700, height: 1.3, z: z))),
                      Words('${list.length}건', style: ts(19 * up, weight: w700, height: 1.3, z: z)),
                    ]),
                  ),
              ],
              if (b.marks.isNotEmpty && !top) ...[
                const SizedBox(height: 10),
                Row(children: [
                  for (final (i, on) in b.marks.indexed) ...[
                    if (i > 0) const SizedBox(width: 4),
                    Expanded(child: Container(height: 5, decoration: BoxDecoration(color: on ? C.strong : const Color(0x2e1b1a1f), borderRadius: BorderRadius.circular(3)))),
                  ],
                ]),
              ],
              if (b.say.isNotEmpty && top && !cells) ...[
                const SizedBox(height: 2),
                // 오늘의 추천은 첫 문장만. 나머지는 누르면 보입니다.
                Words(tile.key == 'today' ? '${b.say.split('. ').first.replaceFirst(RegExp(r'\.$'), '')}.' : b.say, style: ts(14.5 * (xl ? 1.1 : 1), height: 1.4, z: z)),
              ],
            ]),
          ),
          const SizedBox(height: 4),
          if (cells) ...[SizedBox(height: (xl ? 46 : 36) * z, child: _dots(icons, 4, cols: 4, size: xl ? 46 : 36, first: true)), const SizedBox(height: 6)],
          Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            if (top) ...[
              Expanded(
                child: Row(children: [
                  if (!stands && !cells) ...[IconTile(icons.first, size: 36 * z), SizedBox(width: small ? 7 : 10)],
                  Flexible(child: name),
                  if (cells) Words(' $_count', style: ts(16.5 * up, weight: w700, height: 1.25, z: z)),
                  const SizedBox(width: 4),
                  _next(20 * z),
                ]),
              ),
              if (stands && !wide) SizedBox(width: otter * pose.ratio),
            ] else ...[
              // 작은 자리에서 커지는 동안에는 폭이 아직 좁아서 건수만 둡니다.
              // 다 들어가지 않으면 깨알 글씨로 줄이는 대신 뺍니다. 받은 수는 위의 막대로 보입니다.
              if (box.maxWidth > 150 * z && _linesOf(context, b.say, ts(14, height: 1.25, z: z), box.maxWidth - pad * 2 - (scale > 1 ? 40 : 58) * z * scale) == 1) ...[Expanded(child: _fit(Words(b.say, style: ts(14, height: 1.25, z: z)))), const SizedBox(width: 8)] else const Spacer(),
              Flexible(
                flex: box.maxWidth > 150 * z ? 0 : 99,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Row(mainAxisSize: MainAxisSize.min, children: [Words(_count, style: ts(15.5, weight: w700, height: 1.25, z: z)), const SizedBox(width: 2), _next(20 * z)]),
                ),
              ),
            ],
          ]),
        ]),
      );
      return stands ? Stack(fit: StackFit.expand, children: [face, Positioned(right: pad - 2, bottom: pad - 6, child: OtterImage(pose, height: otter))]) : face;
    });
  }

  /// 처음 눌렀을 때 나오는 설명: 무엇이 들어 있는지. 낮은 타일([h]가 2)에서는 줄을 줄입니다.
  Widget _back(int w, int h) {
    final r = state.result!, plan = tile.key == 'plan', info = infoOf(tile.key), todos = r.todosOf(tile.key), b = briefOf(state, tile.key), low = h < 3;
    final list = plan ? [for (final (x, _) in _planItems) x] : tile.key == 'today' ? [state.todayPick!.item] : r.inField(tile.key);
    final one = !plan && todos.isEmpty && list.length == 1 ? list.single : null;
    final head = plan
        ? (state.questions.isEmpty ? '진행 중인 지원' : '오늘 확인할 것부터')
        : todos.isNotEmpty
            ? '${stageNames[r.stage!]} 할 일'
            : b.split.isNotEmpty
                ? b.label
                : tile.key == 'today'
                    ? b.say
                    : r.whyOf(tile.key);
    return Padding(
      padding: low ? EdgeInsets.fromLTRB(13, 9 * z, 11, 8 * z) : EdgeInsets.all(w < 4 ? 13 : 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Expanded(
          child: LayoutBuilder(builder: (context, box) {
            final scale = MediaQuery.textScalerOf(context).scale(16) / 16, width = box.maxWidth, room = box.maxHeight * 1.05;
            final small = ts(low ? 13.5 : 14.5, height: low ? 1.35 : 1.45, z: z), body = ts(14.5, height: 1.35, z: z), bold = ts(low ? 15.5 : 18, weight: w700, height: 1.32, z: z);
            double tall(String text, TextStyle style, {int most = 99, double inset = 0}) => width <= inset ? 0 : _tall(context, text, style, width - inset, most);
            final headTall = tall(head, small) + (low ? 2 : 6);
            // 다 넣으면 깨알 글씨가 되므로, 들어가는 만큼만 보여줍니다. 앞면에 이미 나온 이유를 먼저 뺍니다.
            List<Widget> withHead(double rest, List<Widget> children) => [
                  if (headTall + rest <= room) ...[Words(head, style: small), SizedBox(height: low ? 2 : 6)],
                  ...children,
                ];

            if (one != null) {
              final gap = low ? 2.0 : 6.0, name = tall(one.name, bold, most: 2) + gap;
              double sum(int get, int days) => name + tall(one.get, body, most: get) + (days == 0 ? 0 : 4 + tall(one.when, body, most: days));
              final (get, days) = [if (!low) ...[(3, 2), (2, 2), (2, 1)], (2, 0)].firstWhere((n) => sum(n.$1, n.$2) <= room, orElse: () => low ? (2, 0) : (2, 1));
              return _shrink(withHead(sum(get, days), [
                Words(one.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: bold),
                SizedBox(height: gap),
                Words(one.get, maxLines: get, overflow: TextOverflow.ellipsis, style: body),
                if (days > 0) ...[const SizedBox(height: 4), Words(one.when, maxLines: days, overflow: TextOverflow.ellipsis, style: body)],
              ]));
            }
            if (todos.isNotEmpty) {
              final line = ts(14.5, height: 1.35), pad = low ? 0.0 : 3.0, mark = 14 * scale;
              // 아직 하지 않은 일부터
              final order = [for (final done in const [false, true]) for (final (i, t) in todos.indexed) if (state.isDone(i) == done) (t, done)];
              final each = [for (final (t, _) in order) tall(t, line, most: low ? 1 : 99, inset: mark) + pad * 2], more = tall('그 밖에', line) + pad;
              var n = order.length, sum = each.fold(0.0, (a, b) => a + b);
              while (n > 1 && sum + (n < order.length ? more : 0) > room) {
                sum -= each[--n];
              }
              return _shrink(withHead(sum + (n < order.length ? more : 0), [
                for (final (t, done) in order.take(n))
                  Padding(
                    padding: EdgeInsets.symmetric(vertical: pad),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SizedBox(width: mark, child: Words(done ? '✓' : '·', style: ts(14.5, weight: w700, height: 1.35))),
                      Expanded(
                        child: Words(t,
                            maxLines: low ? 1 : null,
                            overflow: low ? TextOverflow.ellipsis : null,
                            style: line.copyWith(decoration: done ? TextDecoration.lineThrough : null, decorationColor: C.ink)),
                      ),
                    ]),
                  ),
                if (n < order.length) Padding(padding: EdgeInsets.only(left: mark, top: pad), child: Words('그 밖에 ${order.length - n}가지', style: line)),
              ]));
            }
            if (b.split.isNotEmpty) {
              final brief = low || list.length > 8, title = ts(low ? 15 : 16, weight: w700, height: low ? 1.3 : 1.45, z: z), names = ts(14, height: 1.35, z: z), most = b.split.length > 1 ? 1 : 3;
              String join(List<Support> items) => [for (final x in items) x.short].join(', ');
              final sum = !brief ? 0.0 : b.split.fold(0.0, (n, e) => n + tall(e.$1, title) + tall(join(e.$2), names, most: most) + (low ? 0 : 4));
              // 낮은 타일에 묶음이 둘이면 이유는 늘 뺍니다.
              return _shrink((low && b.split.length > 1 ? (double _, List<Widget> c) => c : withHead)(sum, [
                for (final (k, items) in b.split) ...[
                  Words('$k ${items.length}건', style: title),
                  // 건수가 많으면 이름을 다 넣지 않습니다. 넣으면 글자가 읽을 수 없게 작아집니다.
                  if (brief) ...[
                    Words(join(items), maxLines: most, overflow: TextOverflow.ellipsis, style: names),
                    if (!low) const SizedBox(height: 4),
                  ] else ...[
                    const SizedBox(height: 2),
                    Wrap(spacing: 10, runSpacing: 3, children: [
                      for (final x in items) Row(mainAxisSize: MainAxisSize.min, children: [LineIcon(x.icon, size: 18 * z), const SizedBox(width: 4), Words(x.short, style: ts(14.5, height: 1.4, z: z))]),
                    ]),
                    const SizedBox(height: 8),
                  ],
                ],
              ]));
            }
            final row = max((low ? 18 : 21) * z, 15 * 1.3 * z * scale) + (low ? 3 : 10) * z, n = (room / row).floor().clamp(2, h < 4 || r.large ? 3 : 4);
            // 오른쪽 말이 길어서 이름이 잘리면, 이름을 살리고 오른쪽을 줄입니다.
            String tailOf(Support x) {
              final text = _tail(x, plan), left = width - ((low ? 18 : 21) * z + 16) - _wide(context, text, ts(14, height: 1.3, z: z));
              return plan && left < _wide(context, x.short, ts(15, weight: w600, height: 1.3, z: z)) ? '담음' : text;
            }

            return _shrink(withHead(row * min(n, list.length), [
              for (final x in list.take(n))
                Padding(
                  padding: EdgeInsets.symmetric(vertical: (low ? 1.5 : 5) * z),
                  child: Row(children: [
                    LineIcon(x.icon, size: (low ? 18 : 21) * z),
                    const SizedBox(width: 8),
                    Expanded(child: Words(x.short, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(15, weight: w600, height: 1.3, z: z))),
                    const SizedBox(width: 8),
                    Words(tailOf(x), style: ts(14, height: 1.3, z: z)),
                  ]),
                ),
            ]));
          }),
        ),
        SizedBox(height: low ? 3 : 6),
        Row(children: [
          Expanded(child: _fit(Words(info.name, style: ts(low ? 14 : 15, weight: w600, height: 1.25, z: z)))),
          const SizedBox(width: 6),
          // 좁은 타일에서는 건수를 빼서 분야 이름이 작아지지 않게 합니다.
          Words(w < 4 && one == null ? '모두 보기' : _more(list.length, one: one != null, todos: todos.isNotEmpty), style: ts(low ? 14 : 15, height: 1.25, z: z)),
          const SizedBox(width: 2),
          _next(low ? 16 : 18),
        ]),
      ]),
    );
  }

  String _more(int n, {required bool one, required bool todos}) => one ? '자세히 보기' : todos ? '모두 보기' : tile.key == 'culture' ? '$n개 모두 보기' : '$n건 모두 보기';

  String _tail(Support x, bool plan) => plan ? _planState(x) : state.isGot(x) ? '받았어요' : [x.amount, x.tag, x.mark].firstWhere((t) => t.isNotEmpty, orElse: () => '');

  /// 진행 중인 지원의 단계나 끝나는 날. 예: 신청 중, D-2
  String _planState(Support x) {
    final p = state.progressOf(x)!, day = dDay(dueOf(x, p), state.result!.today);
    return p.stage != Stage.picked ? p.stage.text : day.isNotEmpty ? day : nextText(x, p, state.result!.today);
  }

  /// 한 줄로 적을 때의 폭.
  static double _wide(BuildContext context, String text, TextStyle style) {
    final painter = TextPainter(text: TextSpan(text: keepWords(text), style: DefaultTextStyle.of(context).style.merge(style)), textScaler: MediaQuery.textScalerOf(context), textDirection: TextDirection.ltr)..layout();
    final width = painter.width;
    painter.dispose();
    return width;
  }

  /// 글이 몇 줄이 되는지.
  static int _linesOf(BuildContext context, String text, TextStyle style, double width) {
    final painter = TextPainter(text: TextSpan(text: keepWords(text), style: DefaultTextStyle.of(context).style.merge(style)), textScaler: MediaQuery.textScalerOf(context), textDirection: TextDirection.ltr)..layout(maxWidth: width);
    final lines = painter.computeLineMetrics().length;
    painter.dispose();
    return lines;
  }

  /// 글이 차지하는 높이. [most]줄까지만 보여줄 때는 그만큼만 셉니다.
  static double _tall(BuildContext context, String text, TextStyle style, double width, [int most = 99]) =>
      text.isEmpty ? 0 : min(most, _linesOf(context, text, style, width)) * MediaQuery.textScalerOf(context).scale(style.fontSize!) * style.height!;

  /// 값 위에 둘 설명. 둘 다 들어가지 않으면 값을 줄이는 대신 설명을 뺍니다. 금액은 무엇의 금액인지 알아야 해서 짧게라도 남깁니다.
  static String _labelFor(BuildContext context, Brief b, double width, double height, TextStyle small, TextStyle big) {
    if (width <= 0) return '';
    if (_tall(context, b.label, small, width) + _tall(context, b.value, big, width) <= height) return b.label;
    return b.value.contains('원') ? b.label.replaceFirst('알아볼 ', '') : '';
  }

  /// 자리가 모자라면 글을 조금씩 줄여서 넘치지 않게 합니다.
  static Widget _shrink(List<Widget> children) => ShrinkToFit(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: children));

  static Widget _fit(Widget child) => FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: child);
}

/// 지금은 보여줄 지원이 없는 분야의 짧은 설명.
String otherText(AppState state, String field) {
  final r = state.result!, loans = r.loansOf(field).length;
  if (field == 'closed') return '${r.closed.length}건';
  if (loans > 0) return '대출 $loans건';
  return field == 'move' ? '준비 중' : '맞는 지원 없음';
}

(Color background, Color foreground) tileColors(TileSpec t) => switch (t.key) {
      'chat' => (C.strong, C.onStrong),
      _ when t.kind == TileKind.flat => (C.card, C.ink),
      _ => (infoOf(t.key).card, C.ink),
    };

/// 화면 읽기로 들려줄 타일 설명.
String tileLabel(AppState state, TileSpec t) {
  final r = state.result!;
  switch (t.key) {
    case 'chat':
      return '채팅으로 물어보기. 브라우저가 열려요';
    case 'due':
      return '${r.endingTitle} ${r.ending.length}건';
  }
  if (t.kind == TileKind.flat) return '${infoOf(t.key).name}, ${otherText(state, t.key)}';
  if (t.kind == TileKind.tool) return '문화, 행사 ${r.culture.length}개';
  final b = briefOf(state, t.key);
  final value = b.split.isEmpty ? b.value : [for (final (k, l) in b.split) '$k ${l.length}건'].join(', ');
  return [infoOf(t.key).name, b.label, value, b.say].where((s) => s.isNotEmpty).join('. ');
}

/// 설명이 나온 타일을 화면 읽기로 들려줄 말.
String peekLabel(AppState state, TileSpec t) {
  final r = state.result!, todos = r.todosOf(t.key);
  final List<Support> list = switch (t.key) { 'due' => r.ending, 'plan' => [for (final (x, _) in state.active) x], 'today' => [state.todayPick!.item], _ => r.inField(t.key) };
  final text = todos.isNotEmpty
      ? todos.join(', ')
      : list.length == 1
          ? '${list.single.name}. ${list.single.get}. ${list.single.when}'
          : [for (final x in list) x.short].join(', ');
  return '${t.key == 'due' ? r.endingTitle : infoOf(t.key).name}. $text';
}

/// 펼친 묶음 안의 지원 한 칸.
class KidTile extends StatelessWidget {
  const KidTile(this.item, {super.key, required this.color, required this.z, required this.onTap});
  final Support item;
  final Color color;
  final double z;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tappable(
        onTap: onTap,
        color: color,
        radius: 15,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(10, 10, 8, 8),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Align(alignment: Alignment.centerLeft, child: IconTile(item.icon, size: 30 * z)),
            const SizedBox(height: 6),
            Expanded(child: Words(item.short, maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(14.5, weight: w600, height: 1.3, z: z))),
            Words(item.mark, maxLines: 1, style: ts(14, height: 1.3, z: z)),
          ]),
        ),
      );
}

/// 둥근 이름표에 적은 날짜.
class DayPill extends StatelessWidget {
  const DayPill(this.day, {super.key, this.z = 1});
  final DateTime day;
  final double z;

  @override
  Widget build(BuildContext context) => Pill('${day.month}월 ${day.day}일', color: C.apricot, z: z);
}
