import 'package:material_ui/material_ui.dart';

import 'common.dart';
import 'screen.dart';
import 'theme.dart';

/// 광클의 수달. 원본 그림은 design 폴더에 있습니다.
enum Otter {
  /// 손을 흔듦. 시작 화면.
  hello(493 / 480),

  /// 돋보기로 들여다봄. 추천 점검.
  look(382 / 480),

  /// 서류를 듦. 내 계획.
  paper(267 / 299);

  const Otter(this.ratio);

  /// 높이에 견준 너비.
  final double ratio;
}

/// 꾸미는 그림이라 화면 읽기에서는 건너뜁니다.
class OtterImage extends StatelessWidget {
  const OtterImage(this.pose, {super.key, required this.height});
  final Otter pose;
  final double height;

  @override
  Widget build(BuildContext context) => Image.asset(
        'assets/images/otter_${pose.name}.webp',
        width: height * pose.ratio,
        height: height,
        filterQuality: FilterQuality.medium,
        excludeFromSemantics: true,
      );
}

/// 동그란 수달 얼굴.
class OtterFace extends StatelessWidget {
  const OtterFace({super.key, required this.size});
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        padding: EdgeInsets.all(size * .09),
        decoration: const BoxDecoration(shape: BoxShape.circle, color: Colors.white),
        child: Image.asset('assets/images/otter_face.webp', filterQuality: FilterQuality.medium, excludeFromSemantics: true),
      );
}

/// 말풍선으로 이야기하는 수달. 말풍선의 왼쪽 아래만 각져서 수달을 가리킵니다.
class OtterTalk extends StatelessWidget {
  const OtterTalk(this.text, {super.key, required this.size, this.z = 1});
  final String text;
  final double size, z;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        OtterFace(size: size),
        const SizedBox(width: 9),
        Container(
          padding: EdgeInsets.symmetric(horizontal: 11 * z, vertical: 6 * z),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14).copyWith(bottomLeft: const Radius.circular(3))),
          child: Words(text, style: ts(14, weight: w700, height: 1.32, color: C.ink, z: z)),
        ),
      ]);
}

/// 글과 그 오른쪽의 수달. 글이 들어갈 자리가 [room]보다 좁아지거나 눕힌 폰이면 글만 둡니다.
class BesideOtter extends StatelessWidget {
  const BesideOtter(this.pose, {super.key, required this.child, this.height = 96, this.room = 170});
  final Otter? pose;
  final Widget child;
  final double height, room;

  @override
  Widget build(BuildContext context) {
    final pose = this.pose, screen = Screen.of(context);
    if (pose == null || screen.low) return child;
    final h = height * screen.zoom, scale = MediaQuery.textScalerOf(context).scale(16) / 16;
    return LayoutBuilder(
      builder: (context, box) => box.maxWidth - h * pose.ratio - 8 < room * scale
          ? child
          : Row(crossAxisAlignment: CrossAxisAlignment.end, children: [Expanded(child: child), const SizedBox(width: 8), OtterImage(pose, height: h)]),
    );
  }
}
