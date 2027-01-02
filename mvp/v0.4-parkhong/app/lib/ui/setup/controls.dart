import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../common.dart';
import '../theme.dart';

/// 질문 하나. 제목 아래에 고르는 칸이 놓입니다.
class Question extends StatelessWidget {
  const Question(this.title, {super.key, required this.child, this.hint, this.top = 22});
  final String title;
  final String? hint;
  final Widget child;
  final double top;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.only(top: top),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          // 화면의 제목이 곧 질문이면 작은 제목은 두지 않습니다.
          if (title.isNotEmpty) ...[
            Semantics(
              header: true,
              child: Words(title, tail: hint ?? '', tailStyle: ts(14, color: C.sub), style: ts(15.5, weight: w700, color: C.ink)),
            ),
            const SizedBox(height: 8),
          ],
          child,
        ]),
      );
}

/// 하나만 고르는 칸들. [columns]로 나누고, 마지막 줄이 모자라면 마지막 칸을 넓힙니다.
class Choices extends StatelessWidget {
  const Choices({super.key, required this.options, required this.value, required this.onChanged, this.columns = 3, this.wideFirst = false});
  final List<(String, String)> options;
  final String? value;
  final ValueChanged<String> onChanged;
  final int columns;
  final bool wideFirst;

  @override
  Widget build(BuildContext context) {
    final rows = <List<(String, String)>>[];
    var rest = options;
    if (wideFirst) {
      rows.add([options.first]);
      rest = options.sublist(1);
    }
    for (var i = 0; i < rest.length; i += columns) {
      rows.add(rest.sublist(i, i + columns > rest.length ? rest.length : i + columns));
    }
    return Column(children: [
      for (final (i, row) in rows.indexed)
        Padding(
          padding: EdgeInsets.only(top: i == 0 ? 0 : 8),
          child: IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final (j, (v, text)) in row.indexed) ...[
                if (j > 0) const SizedBox(width: 8),
                Expanded(
                  flex: j == row.length - 1 ? columns - row.length + 1 : 1,
                  child: _Choice(text, on: v == value, onTap: () => onChanged(v)),
                ),
              ],
            ]),
          ),
        ),
    ]);
  }
}

class _Choice extends StatelessWidget {
  const _Choice(this.text, {required this.on, required this.onTap});
  final String text;
  final bool on;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        inMutuallyExclusiveGroup: true,
        checked: on,
        child: Material(
          color: on ? C.picked : C.card,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1)),
          child: InkWell(
            onTap: onTap,
            child: Container(
              constraints: const BoxConstraints(minHeight: 50),
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
              alignment: Alignment.center,
              child: Words(text, textAlign: TextAlign.center, style: ts(16, height: 1.3, weight: on ? w700 : FontWeight.w400, color: C.ink)),
            ),
          ),
        ),
      );
}

/// 아이콘과 이름이 있는 큰 칸. 고르면 바로 아래에 이어서 묻는 것이 열립니다.
class PickCard extends StatelessWidget {
  const PickCard({super.key, required this.title, required this.on, required this.onTap, this.icon, this.subtitle, this.many = false, this.slim = false, this.tint = C.sky, this.child});
  final String title;
  final String? icon, subtitle;
  final bool on, many;

  /// 고를 것이 많은 화면에서 칸을 낮춥니다.
  final bool slim;

  /// 아이콘의 동그라미 색.
  final Color tint;
  final VoidCallback onTap;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final open = on && child != null;
    return Padding(
      padding: EdgeInsets.only(top: slim ? 7 : 10),
      child: Material(
        color: C.card,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1)),
        child: AnimatedSize(
          duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : const Duration(milliseconds: 200),
          alignment: Alignment.topCenter,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Semantics(
              checked: on,
              inMutuallyExclusiveGroup: !many,
              child: Material(
                color: on ? C.picked : C.card,
                child: InkWell(
                  onTap: onTap,
                  child: Container(
                    constraints: BoxConstraints(minHeight: slim ? 52 : icon == null ? 56 : 72),
                    padding: EdgeInsets.symmetric(horizontal: 14, vertical: slim ? 6 : 10),
                    child: Row(children: [
                      if (icon != null) ...[IconTile(icon!, color: tint, size: slim ? 36 : 44), const SizedBox(width: 13)],
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Words(title, style: ts(icon == null ? 16 : 17, height: 1.35, weight: on ? w700 : w600, color: C.ink)),
                          if (subtitle != null) Words(subtitle!, style: ts(14, color: C.sub)),
                        ]),
                      ),
                      const SizedBox(width: 10),
                      CheckMark(on: on, round: !many),
                    ]),
                  ),
                ),
              ),
            ),
            if (open) Padding(padding: const EdgeInsets.fromLTRB(14, 0, 14, 16), child: child),
          ]),
        ),
      ),
    );
  }
}

/// 만 나이. 숫자를 바로 적거나 한 살씩 바꿉니다.
class AgeStepper extends StatefulWidget {
  const AgeStepper({super.key, required this.value, required this.onChanged, required this.min, required this.max, required this.initial, required this.label, this.small = false});
  final int? value;
  final ValueChanged<int?> onChanged;

  /// [initial]은 아직 비어 있을 때 버튼을 누르면 시작하는 나이.
  final int min, max, initial;
  final String label;
  final bool small;

  @override
  State<AgeStepper> createState() => _AgeStepperState();
}

class _AgeStepperState extends State<AgeStepper> {
  late final _text = TextEditingController(text: widget.value?.toString() ?? '');

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _step(int by) {
    final v = widget.value;
    final next = v == null ? widget.initial : (v + by).clamp(widget.min, widget.max);
    _text.text = '$next';
    widget.onChanged(next);
  }

  Widget _button(String icon, String label, int by) => Tappable(
        label: label,
        onTap: () => _step(by),
        color: C.card,
        radius: 30,
        border: const BorderSide(color: C.line),
        child: SizedBox.square(dimension: widget.small ? 52 : 60, child: Center(child: LineIcon(icon, size: 26, stroke: 2.2, color: C.ink))),
      );

  @override
  Widget build(BuildContext context) {
    final digits = widget.small ? 36.0 : MediaQuery.sizeOf(context).width < 320 ? 54.0 : 72.0, // 아주 좁은 폰에서는 숫자를 조금 작게
         unit = ts(widget.small ? 17 : 22, weight: w600, color: C.ink);
    // 숫자가 이미 커서, 글자를 크게 쓰는 폰에서도 더 키우지 않습니다.
    return MediaQuery.withNoTextScaling(child: Row(mainAxisAlignment: widget.small ? MainAxisAlignment.start : MainAxisAlignment.spaceBetween, children: [
      _button('minus', '한 살 줄이기', -1),
      Padding(
        padding: EdgeInsets.symmetric(horizontal: widget.small ? 16 : 0),
        child: Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
          Words('만', style: unit),
          const SizedBox(width: 6),
          SizedBox(
            width: digits * 1.36,
            child: TextField(
              controller: _text,
              keyboardType: TextInputType.number,
              textInputAction: TextInputAction.done,
              textAlign: TextAlign.center,
              maxLength: 2,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              style: ts(digits, weight: w700, color: C.ink, height: 1.1, spacing: -1),
              decoration: InputDecoration(
                isDense: true,
                counterText: '',
                hintText: '00',
                hintStyle: ts(digits, weight: w700, color: const Color(0xffcfc5ab), height: 1.1, spacing: -1),
                contentPadding: EdgeInsets.only(top: widget.small ? 4 : 0, bottom: 4),
                constraints: const BoxConstraints(minHeight: 48),
                enabledBorder: UnderlineInputBorder(borderSide: BorderSide(color: C.strong, width: widget.small ? 2 : 3)),
                focusedBorder: UnderlineInputBorder(borderSide: BorderSide(color: C.strong, width: widget.small ? 3 : 4)),
                semanticCounterText: '',
              ),
              onChanged: (t) {
                final n = int.tryParse(t);
                widget.onChanged(n != null && n >= widget.min && n <= widget.max ? n : null);
              },
            ),
          ),
          const SizedBox(width: 6),
          Words('세', style: unit),
        ]),
      ),
      _button('plus', '한 살 늘리기', 1),
    ]));
  }
}

/// 나이 길. 19세, 34세, 39세에서 되는 지원이 달라집니다.
class AgeLine extends StatelessWidget {
  const AgeLine(this.age, {super.key});
  final int? age;

  static double _at(int n) => (n.clamp(15, 45) - 15) / 30;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: SizedBox(
          height: 78,
          child: LayoutBuilder(builder: (context, box) {
            final w = box.maxWidth;
            return Stack(clipBehavior: Clip.none, children: [
              Positioned(left: 0, right: 0, top: 18, child: CustomPaint(size: Size(w, 4), painter: const DashPainter(Axis.horizontal))),
              Positioned(left: w * _at(19), width: w * (_at(39) - _at(19)), top: 18, height: 4, child: const ColoredBox(color: C.strong)),
              for (final n in const [19, 34, 39])
                Positioned(
                  left: w * _at(n) - 24,
                  width: 48,
                  top: 12,
                  child: Column(children: [
                    Container(width: 16, height: 16, decoration: BoxDecoration(color: C.paper, shape: BoxShape.circle, border: Border.all(color: C.strong, width: 3))),
                    const SizedBox(height: 10),
                    Words('$n세', style: ts(14, color: C.sub)),
                  ]),
                ),
              if (age != null)
                AnimatedPositioned(
                  duration: const Duration(milliseconds: 260),
                  curve: Curves.easeOutCubic,
                  left: w * _at(age!) - 20,
                  top: 0,
                  child: Container(
                    width: 40,
                    height: 40,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: C.strong, shape: BoxShape.circle, border: Border.all(color: C.paper, width: 3), boxShadow: const [BoxShadow(color: C.strong, spreadRadius: 2)]),
                    child: Words('$age', textScaler: TextScaler.noScaling, style: ts(14, weight: w700, color: C.onStrong, height: 1)),
                  ),
                ),
            ]);
          }),
        ),
      );
}

class DashPainter extends CustomPainter {
  const DashPainter(this.axis);
  final Axis axis;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = C.dash;
    final length = axis == Axis.horizontal ? size.width : size.height;
    for (var at = 0.0; at < length; at += 13) {
      final end = at + 8 < length ? 8.0 : length - at;
      canvas.drawRect(axis == Axis.horizontal ? Rect.fromLTWH(at, 0, end, size.height) : Rect.fromLTWH(0, at, size.width, end), paint);
    }
  }

  @override
  bool shouldRepaint(DashPainter old) => old.axis != axis;
}

/// 년과 월을 고르는 칸.
class PickNumber extends StatelessWidget {
  const PickNumber({super.key, required this.unit, required this.label, required this.values, required this.value, required this.onChanged});
  final String unit, label;
  final List<int> values;
  final int? value;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final on = value != null;
    return Semantics(
      label: label,
      child: Container(
        constraints: const BoxConstraints(minHeight: 54),
        padding: const EdgeInsets.only(left: 16, right: 10),
        decoration: BoxDecoration(
            color: on ? C.picked : C.card, borderRadius: BorderRadius.circular(16), border: Border.all(color: on ? C.strong : C.line, width: on ? 2 : 1)),
        child: DropdownButtonHideUnderline(
          child: DropdownButton<int>(
            value: value,
            isExpanded: true,
            menuMaxHeight: 360,
            hint: Words(unit, style: ts(17, color: C.sub)),
            icon: const LineIcon('down', size: 20, color: C.sub),
            style: ts(17, weight: on ? w700 : FontWeight.w400, color: C.ink).copyWith(fontFamily: 'Pretendard'),
            items: [for (final v in values) DropdownMenuItem(value: v, child: Words('$v$unit'))],
            onChanged: (v) => onChanged(v!),
          ),
        ),
      ),
    );
  }
}
