import 'package:material_ui/material_ui.dart';

import 'icon_paths.dart';
import 'svg_path.dart';
import 'theme.dart';

/// "2026-11-13부터"처럼 자료에 적힌 날짜를 "2026년 11월 13일부터"로 읽기 쉽게 바꿉니다. 뒤에 이어지는 "~04-30"도 함께 바꿉니다.
String plainDates(String text) {
  final day = RegExp(r'(?<![\d-])(20\d{2})-(\d{2})-(\d{2})(?![\d-]|\.\d)');
  if (!day.hasMatch(text)) return text;
  return text
      .replaceAllMapped(day, (m) => '${m[1]}년 ${int.parse(m[2]!)}월 ${int.parse(m[3]!)}일')
      .replaceAllMapped(RegExp(r'(?<![\d-])(\d{2})-(\d{2})(?![\d-])'), (m) => '${int.parse(m[1]!)}월 ${int.parse(m[2]!)}일');
}

/// 한글 글자 사이에 보이지 않는 이음표를 넣어, 낱말 중간에서 줄이 바뀌지 않게 합니다. (웹의 word-break: keep-all)
/// "150만 원"의 "원", "지원 1건"의 "1건", "3개월 안"의 "안"도 다음 줄로 떨어지지 않게 줄바꿈 없는 빈칸으로 바꾸고, 긴 이름은 괄호 앞에서 나눕니다.
String keepWords(String text) => plainDates(text)
    .replaceAllMapped(RegExp(r'[\d백천만억] (?=원)|[가-힣] (?=\d+건)|월 (?=\d{1,2}일)|(?:개월|시간|[일주년]) (?=[안전뒤](?![가-힣]))'), (m) => '${m[0]!.trimRight()}\u00a0')
    .replaceAllMapped(RegExp(r'[가-힣](?=[^\s(])|[^\s](?=[가-힣])'), (m) => '${m[0]}\u2060');

/// 앱의 모든 글. 화면 읽기에는 이음표 없는 원래 글을 넘깁니다.
class Words extends StatelessWidget {
  const Words(this.data, {super.key, this.tail = '', this.tailStyle, this.style, this.textAlign, this.maxLines, this.overflow, this.textScaler});
  final String data;

  /// 뒤에 다른 모양으로 붙는 작은 글. 예: 지원 이름 뒤의 "어머니"
  final String tail;
  final TextStyle? tailStyle;
  final TextStyle? style;
  final TextAlign? textAlign;
  final int? maxLines;
  final TextOverflow? overflow;
  final TextScaler? textScaler;

  @override
  Widget build(BuildContext context) =>
      Text.rich(
        TextSpan(text: keepWords(data), children: [if (tail.isNotEmpty) TextSpan(text: '  ${keepWords(tail)}', style: tailStyle)]),
        semanticsLabel: tail.isEmpty ? plainDates(data) : '${plainDates(data)}, $tail',
        style: style,
        textAlign: textAlign,
        maxLines: maxLines,
        overflow: overflow,
        textScaler: textScaler,
      );
}

final _cache = <String, Path>{};

/// 선 아이콘. 옆에 늘 글이 있어서 화면 읽기에서는 건너뜁니다.
class LineIcon extends StatelessWidget {
  const LineIcon(this.name, {super.key, this.size = 24, this.color, this.stroke = 1.7, this.fill = false});
  final String name;
  final double size, stroke;
  final Color? color;
  final bool fill;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: CustomPaint(
          size: Size.square(size),
          painter: _IconPainter(_cache[name] ??= parseSvgPath(iconPaths[name] ?? iconPaths['clip']!), color ?? DefaultTextStyle.of(context).style.color ?? C.ink, stroke, fill),
        ),
      );
}

class _IconPainter extends CustomPainter {
  _IconPainter(this.path, this.color, this.stroke, this.fill);
  final Path path;
  final Color color;
  final double stroke;
  final bool fill;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    if (fill) canvas.drawPath(path, Paint()..color = color);
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(_IconPainter old) => old.path != path || old.color != color || old.stroke != stroke || old.fill != fill;
}

/// 화면의 바탕. 크림색이 아래로 갈수록 조금 노래집니다.
class PageShade extends StatelessWidget {
  const PageShade({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment(-.5, -1), end: Alignment(.5, 1), colors: [Color(0xfff4f0ea), Color(0xfff7f0de), Color(0xfff5e8c0)], stops: [0, .55, 1]),
        ),
        child: DecoratedBox(
          decoration: const BoxDecoration(gradient: RadialGradient(center: Alignment.topRight, radius: 1.1, colors: [Color(0xfff7ebc4), Color(0x00f7ebc4)])),
          child: child,
        ),
      );
}

/// 바탕이 있는 화면 한 장.
class PageFrame extends StatelessWidget {
  const PageFrame({super.key, required this.body, this.bottom});
  final Widget body;
  final Widget? bottom;

  @override
  Widget build(BuildContext context) => PageShade(child: Scaffold(backgroundColor: Colors.transparent, bottomNavigationBar: bottom, body: body));
}

/// 내용을 담는 흰 카드.
class SoftCard extends StatelessWidget {
  const SoftCard({super.key, required this.child, this.color = C.card, this.padding = const EdgeInsets.fromLTRB(16, 14, 16, 14), this.radius = 20});
  final Widget child;
  final Color color;
  final EdgeInsets padding;
  final double radius;

  @override
  Widget build(BuildContext context) => Material(
        color: color,
        clipBehavior: Clip.antiAlias,
        borderRadius: BorderRadius.circular(radius),
        child: SizedBox(width: double.infinity, child: Padding(padding: padding, child: child)),
      );
}

/// 동그라미 안의 아이콘. 파스텔 카드에는 흰 동그라미, 흰 카드에는 파스텔 동그라미를 씁니다.
class IconTile extends StatelessWidget {
  const IconTile(this.icon, {super.key, this.color = C.card, this.size = 36});
  final String icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        child: LineIcon(icon, size: size * .56, stroke: 1.8, color: color == C.strong ? C.onStrong : C.ink),
      );
}

/// 짧은 말을 담는 둥근 이름표.
class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.color = C.card, this.icon, this.z = 1});
  final String text;
  final String? icon;
  final Color color;
  final double z;

  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.symmetric(horizontal: 11 * z, vertical: 3.5 * z),
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(20 * z)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) Padding(padding: EdgeInsets.only(right: 5 * z), child: LineIcon(icon!, size: 17 * z, stroke: 2, color: C.ink)),
          Flexible(child: Words(text, style: ts(14, weight: w600, height: 1.35, color: C.ink, z: z))),
        ]),
      );
}

/// 누를 수 있는 면. 높이는 44 이상으로 씁니다.
class Tappable extends StatelessWidget {
  const Tappable({super.key, required this.child, required this.onTap, this.color = Colors.transparent, this.radius = 0, this.border, this.label, this.expanded, this.selected});
  final Widget child;
  final VoidCallback? onTap;
  final Color color;
  final double radius;
  final BorderSide? border;
  final String? label;
  final bool? expanded, selected;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: label,
        expanded: expanded,
        selected: selected,
        container: true,
        excludeSemantics: label != null,
        onTap: label != null ? onTap : null,
        child: Material(
          color: color,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radius), side: border ?? BorderSide.none),
          child: InkWell(onTap: onTap, child: child),
        ),
      );
}

/// 화면 아래의 큰 버튼.
class BigButton extends StatelessWidget {
  const BigButton(this.text, {super.key, required this.onTap, this.lead, this.waiting = false});
  final String text;
  final VoidCallback onTap;

  /// 아직 고를 것이 남았는지. 옅게 보이지만 누를 수 있고, 누르면 무엇이 남았는지 알려줍니다.
  final bool waiting;

  /// 글 앞의 그림.
  final Widget? lead;

  @override
  Widget build(BuildContext context) => Tappable(
        onTap: onTap,
        color: waiting ? C.gray : C.strong,
        radius: 29,
        child: Container(
          constraints: const BoxConstraints(minHeight: 58, minWidth: double.infinity),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          // 자리가 남아도 늘어나지 않고 글의 높이만큼만 씁니다.
          child: Center(
            heightFactor: 1,
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              if (lead != null) Padding(padding: const EdgeInsets.only(right: 9), child: lead),
              Flexible(child: Words(text, textAlign: TextAlign.center, style: ts(17.5, weight: w700, color: waiting ? C.grayInk : C.onStrong, height: 1.3))),
            ]),
          ),
        ),
      );
}

/// 큰 버튼 아래의 작은 버튼.
class LinkButton extends StatelessWidget {
  const LinkButton(this.text, {super.key, required this.onTap, this.color = C.ink});
  final String text;
  final VoidCallback onTap;
  final Color color;

  @override
  Widget build(BuildContext context) => Tappable(
        onTap: onTap,
        radius: 24,
        child: Container(
          constraints: const BoxConstraints(minHeight: 48, minWidth: double.infinity),
          alignment: Alignment.center,
          child: Words(text, textAlign: TextAlign.center, style: ts(15.5, weight: w600, color: color)),
        ),
      );
}

/// 고른 것을 표시하는 동그라미나 네모.
class CheckMark extends StatelessWidget {
  const CheckMark({super.key, required this.on, this.round = false});
  final bool on, round;

  @override
  Widget build(BuildContext context) => Container(
        width: 24,
        height: 24,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: on ? C.strong : null,
          border: Border.all(color: on ? C.strong : C.boxLine, width: 2),
          borderRadius: BorderRadius.circular(round ? 12 : 7),
        ),
        child: on ? const LineIcon('check', size: 16, stroke: 3.2, color: C.onStrong) : null,
      );
}

/// 노란 바탕의 주의할 것.
class NoticeBox extends StatelessWidget {
  const NoticeBox(this.title, this.items, {super.key, this.z = 1});
  final String title;
  final List<String> items;
  final double z;

  @override
  Widget build(BuildContext context) => SoftCard(
        color: C.amberBg,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Semantics(header: true, child: Words(title, style: ts(16, weight: w700, color: C.amber, z: z))),
          const SizedBox(height: 4),
          Dots(items, color: C.amber, z: z),
        ]),
      );
}

/// 앞에 물음표나 체크 표시가 있는 목록. 누르는 칸이 아니라서 빈 동그라미는 쓰지 않습니다.
class MarkList extends StatelessWidget {
  const MarkList(this.items, {super.key, required this.done, this.z = 1});
  final List<String> items;

  /// 이미 맞는 조건이면 체크, 확인할 것이면 물음표.
  final bool done;
  final double z;

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        for (final t in items)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              ExcludeSemantics(
                child: Container(
                  width: 22 * z,
                  height: 22 * z,
                  margin: EdgeInsets.only(right: 10, top: 1 * z),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: done ? C.strong : C.top, shape: BoxShape.circle),
                  child: done ? LineIcon('check', size: 14 * z, stroke: 3, color: C.onStrong) : Words('?', textScaler: TextScaler.noScaling, style: ts(14, weight: w700, height: 1, color: C.ink, z: z)),
                ),
              ),
              Expanded(child: Words(t, style: ts(16, z: z))),
            ]),
          ),
      ]);
}

/// 앞에 점이 붙는 목록.
class Dots extends StatelessWidget {
  const Dots(this.items, {super.key, required this.color, this.z = 1});
  final List<String> items;
  final Color color;
  final double z;

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        for (final t in items)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                  margin: EdgeInsets.only(left: 3, right: 9, top: 9 * z), width: 6, height: 6, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
              Expanded(child: Words(t, style: ts(16, z: z))),
            ]),
          ),
      ]);
}

/// 한 줄 안에 둘 이상을 나란히 두고 사이에 가는 줄을 긋습니다.
List<Widget> divided(Iterable<Widget> children) => [
      for (final (i, w) in children.indexed) ...[if (i > 0) const Divider(height: 1, thickness: 1, color: C.line), w],
    ];
