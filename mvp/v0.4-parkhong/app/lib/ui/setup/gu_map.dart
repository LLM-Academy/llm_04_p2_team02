import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../common.dart';
import '../screen.dart';
import '../svg_path.dart';
import '../theme.dart';

/// 간단하게 그린 광주 다섯 구. 지도 모양은 실제와 다릅니다.
const _shapes = <String, (String, Offset)>{
  '북구': ('M203 1 338 48 353 150 259 173 153 103 83 50Z', Offset(247, 86)),
  '광산구': ('M83 50 153 103 134 198 153 296 67 334 10 248 2 113Z', Offset(74, 192)),
  '서구': ('M153 103 259 173 204 266 153 296 134 198Z', Offset(184, 203)),
  '동구': ('M259 173 353 150 359 273 278 334 204 266Z', Offset(285, 247)),
  '남구': ('M204 266 278 334 215 409 105 391 67 334 153 296Z', Offset(172, 352)),
};
const _box = Size(362, 412);
final _paths = {for (final MapEntry(:key, :value) in _shapes.entries) key: parseSvgPath(value.$1)};

class GuMap extends StatelessWidget {
  const GuMap({super.key, required this.value, required this.onChanged});
  final String? value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, limit) {
        final screen = Screen.of(context);
        final scale = min(limit.maxWidth / _box.width, screen.low ? (screen.size.height - 96) / _box.height : 1.1 * screen.zoom);
        return Column(children: [
          SizedBox(
            width: _box.width * scale,
            height: _box.height * scale,
            child: Stack(children: [
              Positioned.fill(
                child: GestureDetector(
                  excludeFromSemantics: true,
                  onTapUp: (d) {
                    final p = d.localPosition / scale;
                    for (final MapEntry(:key, value: path) in _paths.entries) {
                      if (path.contains(p)) return onChanged(key);
                    }
                  },
                  child: CustomPaint(painter: _MapPainter(value, scale, DefaultTextStyle.of(context).style.fontFamily)),
                ),
              ),
              // 화면 읽기와 키보드로도 고를 수 있게 이름 자리에 버튼을 둡니다.
              for (final MapEntry(:key, value: (_, at)) in _shapes.entries)
                Positioned(
                  left: at.dx * scale - 36,
                  top: at.dy * scale - 24,
                  width: 72,
                  height: 48,
                  child: Semantics(
                    inMutuallyExclusiveGroup: true,
                    checked: value == key,
                    label: key,
                    child: InkWell(key: ValueKey('gu-$key'), borderRadius: BorderRadius.circular(8), onTap: () => onChanged(key)),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 14),
          Words('지도 모양은 간단하게 그린 것이에요.', style: ts(14.5, color: C.sub)),
        ]);
      });
}

class _MapPainter extends CustomPainter {
  _MapPainter(this.value, this.scale, this.font);
  final String? value, font;
  final double scale;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(scale);
    final edge = Paint()
      ..color = C.paper
      ..style = PaintingStyle.stroke
      ..strokeWidth = 7
      ..strokeJoin = StrokeJoin.round;
    for (final MapEntry(:key, value: path) in _paths.entries) {
      canvas
        ..drawPath(path, Paint()..color = key == value ? C.top : C.card)
        ..drawPath(path, edge);
    }
    for (final MapEntry(:key, value: (_, at)) in _shapes.entries) {
      final on = key == value;
      final text = TextPainter(
          text: TextSpan(text: on ? '$key ✓' : key, style: ts(18.5, weight: on ? w700 : w600, color: C.ink, height: 1).copyWith(fontFamily: 'Pretendard')),
          textDirection: TextDirection.ltr)
        ..layout();
      text.paint(canvas, at - Offset(text.width / 2, text.height / 2 + 4));
      text.dispose();
    }
  }

  @override
  bool shouldRepaint(_MapPainter old) => old.value != value || old.scale != scale;
}
