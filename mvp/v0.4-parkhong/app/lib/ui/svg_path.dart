import 'dart:ui';

final _token = RegExp(r'[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)');

/// SVG path 글을 그림으로 바꿉니다. 아이콘과 지도에 쓰는 M L H V C S A Z만 읽습니다.
Path parseSvgPath(String d) {
  final tokens = _token.allMatches(d).map((m) => m[0]!).toList();
  final path = Path();
  var i = 0, x = 0.0, y = 0.0, startX = 0.0, startY = 0.0, controlX = 0.0, controlY = 0.0;
  var command = '', before = '';
  double next() => double.parse(tokens[i++]);

  while (i < tokens.length) {
    if (RegExp('[a-zA-Z]').hasMatch(tokens[i])) command = tokens[i++];
    final relative = command == command.toLowerCase();
    final ox = relative ? x : 0.0, oy = relative ? y : 0.0;
    switch (command.toUpperCase()) {
      case 'M':
        x = ox + next();
        y = oy + next();
        path.moveTo(x, y);
        (startX, startY) = (x, y);
        command = relative ? 'l' : 'L'; // 이어지는 숫자는 선
      case 'L':
        x = ox + next();
        y = oy + next();
        path.lineTo(x, y);
      case 'H':
        x = ox + next();
        path.lineTo(x, y);
      case 'V':
        y = oy + next();
        path.lineTo(x, y);
      case 'C' || 'S':
        final smooth = command.toUpperCase() == 'S';
        final curve = 'CS'.contains(before) && before.isNotEmpty;
        final x1 = smooth ? (curve ? 2 * x - controlX : x) : ox + next();
        final y1 = smooth ? (curve ? 2 * y - controlY : y) : oy + next();
        controlX = ox + next();
        controlY = oy + next();
        x = ox + next();
        y = oy + next();
        path.cubicTo(x1, y1, controlX, controlY, x, y);
      case 'A':
        final rx = next(), ry = next(), rotation = next();
        final large = next() != 0, clockwise = next() != 0;
        x = ox + next();
        y = oy + next();
        path.arcToPoint(Offset(x, y), radius: Radius.elliptical(rx, ry), rotation: rotation, largeArc: large, clockwise: clockwise);
      case 'Z':
        path.close();
        (x, y) = (startX, startY);
      default:
        throw FormatException('읽을 수 없는 path 명령: $command', d);
    }
    before = command.toUpperCase();
  }
  return path;
}
