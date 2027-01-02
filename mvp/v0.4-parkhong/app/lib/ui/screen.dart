import 'package:flutter/rendering.dart';
import 'package:material_ui/material_ui.dart';

/// 폰마다 다른 화면 크기에 맞추는 규칙. 모든 화면이 여기서 정한 값을 씁니다.
class Screen {
  Screen.of(BuildContext context) : size = MediaQuery.sizeOf(context);
  const Screen(this.size);
  final Size size;

  /// 눕힌 폰처럼 낮고 넓은 화면. 제목은 왼쪽, 내용은 오른쪽에 나눠 둡니다.
  bool get low => size.height < 500 && size.width >= 560;

  /// 접는 폰을 펼쳤거나 태블릿일 때.
  bool get wide => size.shortestSide >= 600;

  /// 좌우 여백.
  double get side => size.width < 340 ? 16 : wide ? 28 : 24;

  /// 글을 읽는 화면의 가장 넓은 폭. 줄이 너무 길면 읽기 어렵습니다.
  double get page => low ? 920 : 680;

  /// 글자 배율. 보통 폰(340~400)은 그대로, 아주 좁으면 조금 줄이고 큰 화면에서는 키웁니다. 짧은 변으로 정해서 눕혀도 바뀌지 않습니다.
  double get zoom {
    const points = [(280.0, .93), (340.0, 1.0), (400.0, 1.0), (440.0, 1.05), (600.0, 1.12), (820.0, 1.22)];
    final w = size.shortestSide;
    if (w <= points.first.$1) return points.first.$2;
    for (var i = 1; i < points.length; i++) {
      final (a, from) = points[i - 1];
      final (b, to) = points[i];
      if (w <= b) return from + (to - from) * (w - a) / (b - a);
    }
    return points.last.$2;
  }
}

/// 내용을 가운데에 알맞은 폭으로 두고, 화면 크기에 맞게 글자를 키웁니다.
class PageBody extends StatelessWidget {
  const PageBody({super.key, required this.child, this.alignment = Alignment.topCenter, this.heightFactor});
  final Widget child;
  final AlignmentGeometry alignment;
  final double? heightFactor;

  @override
  Widget build(BuildContext context) {
    final screen = Screen.of(context), zoom = screen.zoom;
    final body = ConstrainedBox(constraints: BoxConstraints(maxWidth: screen.page), child: child);
    return Align(
      alignment: alignment,
      heightFactor: heightFactor,
      child: zoom == 1
          ? body
          : MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(MediaQuery.textScalerOf(context).scale(16) / 16 * zoom)),
              child: body,
            ),
    );
  }
}

/// 제목, 내용, 아래 버튼이 있는 화면의 틀. 눕힌 폰에서는 제목과 버튼을 왼쪽에, 내용을 오른쪽에 둡니다.
class SplitFrame extends StatelessWidget {
  const SplitFrame({super.key, this.top, required this.title, required this.children, this.bottom, this.titleTop = 6});

  /// 맨 위의 뒤로 가기와 진행 막대. 함께 밀리지 않습니다.
  final Widget? top;
  final List<Widget> title, children;
  final Widget? bottom;

  /// 제목 위의 빈자리.
  final double titleTop;

  @override
  Widget build(BuildContext context) {
    final screen = Screen.of(context), side = screen.side;
    Widget column(List<Widget> children) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children);
    final head = top == null ? null : Padding(padding: EdgeInsets.fromLTRB(side, 14, side, 0), child: top);
    final foot = bottom == null ? null : Padding(padding: EdgeInsets.fromLTRB(side, 10, side, screen.low ? 12 : 18), child: bottom);
    if (!screen.low) {
      return PageBody(
        child: Column(children: [
          ?head,
          Expanded(child: SingleChildScrollView(padding: EdgeInsets.fromLTRB(side, titleTop, side, 20), child: column([...title, ...children]))),
          ?foot,
        ]),
      );
    }
    return PageBody(
      child: Row(children: [
        Expanded(
          flex: 2,
          child: Column(children: [
            ?head,
            Expanded(child: SingleChildScrollView(padding: EdgeInsets.fromLTRB(side, top == null ? 24 : 2, side, 8), child: column(title))),
            ?foot,
          ]),
        ),
        Expanded(flex: 3, child: SingleChildScrollView(padding: EdgeInsets.fromLTRB(0, 4, side, 16), child: column(children))),
      ]),
    );
  }
}

/// [top]과 [bottom] 사이에 남는 높이를 [middle]에 알려 줍니다. [middle]은 받은 최소 높이(minHeight)만큼 채우거나 더 길어질 수 있습니다.
class FillBetween extends MultiChildRenderObjectWidget {
  FillBetween({super.key, required this.height, required Widget top, required Widget middle, required Widget bottom}) : super(children: [top, middle, bottom]);

  /// 한 화면에 보이는 높이.
  final double height;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderFillBetween(height);

  @override
  void updateRenderObject(BuildContext context, covariant RenderObject renderObject) => (renderObject as _RenderFillBetween).height = height;
}

class _FillData extends ContainerBoxParentData<RenderBox> {}

class _RenderFillBetween extends RenderBox with ContainerRenderObjectMixin<RenderBox, _FillData>, RenderBoxContainerDefaultsMixin<RenderBox, _FillData> {
  _RenderFillBetween(this._height);
  double _height;
  set height(double value) {
    if (_height == value) return;
    _height = value;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _FillData) child.parentData = _FillData();
  }

  @override
  void performLayout() {
    final width = constraints.maxWidth, across = BoxConstraints.tightFor(width: width);
    final top = firstChild!, middle = childAfter(top)!, bottom = lastChild!;
    top.layout(across, parentUsesSize: true);
    bottom.layout(across, parentUsesSize: true);
    final rest = _height - top.size.height - bottom.size.height;
    middle.layout(BoxConstraints(minWidth: width, maxWidth: width, minHeight: rest < 0 ? 0 : rest), parentUsesSize: true);
    (middle.parentData! as _FillData).offset = Offset(0, top.size.height);
    (bottom.parentData! as _FillData).offset = Offset(0, top.size.height + middle.size.height);
    size = constraints.constrain(Size(width, top.size.height + middle.size.height + bottom.size.height));
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) => defaultHitTestChildren(result, position: position);

  @override
  void paint(PaintingContext context, Offset offset) => defaultPaint(context, offset);
}
