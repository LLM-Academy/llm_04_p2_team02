import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// 높이가 모자라면 내용을 조금씩 줄입니다. FittedBox와 달리 줄어든 만큼 폭을 넓게 써서 오른쪽이 비지 않습니다.
class ShrinkToFit extends SingleChildRenderObjectWidget {
  const ShrinkToFit({super.key, required super.child});

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderShrinkToFit();
}

class _RenderShrinkToFit extends RenderProxyBox {
  double _scale = 1;

  @override
  void performLayout() {
    size = constraints.biggest;
    for (_scale = 1; ; _scale -= .05) {
      child!.layout(BoxConstraints.tightFor(width: size.width / _scale), parentUsesSize: true);
      if (child!.size.height * _scale <= size.height || _scale < .4) break;
    }
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) => transform.scaleByDouble(_scale, _scale, 1, 1);

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      result.addWithPaintTransform(transform: Matrix4.diagonal3Values(_scale, _scale, 1), position: position, hitTest: (r, p) => child!.hitTest(r, position: p));

  @override
  void paint(PaintingContext context, Offset offset) {
    layer = context.pushTransform(needsCompositing, offset, Matrix4.diagonal3Values(_scale, _scale, 1), super.paint, oldLayer: layer as TransformLayer?);
  }
}
