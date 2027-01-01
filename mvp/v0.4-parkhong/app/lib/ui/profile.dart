import 'package:material_ui/material_ui.dart';

import '../state/app_state.dart';

/// 동그란 프로필. 넣은 사진이 없으면 수달 얼굴입니다.
class Avatar extends StatelessWidget {
  const Avatar({super.key, required this.size});
  final double size;

  @override
  Widget build(BuildContext context) {
    final photo = AppScope.of(context).photo;
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white, border: Border.all(color: Colors.white, width: size > 50 ? 2.5 : 2)),
        clipBehavior: Clip.antiAlias,
        child: photo == null
            ? Padding(padding: EdgeInsets.all(size * .1), child: Image.asset('assets/images/otter_face.webp', filterQuality: FilterQuality.medium))
            : Image.memory(photo, fit: BoxFit.cover, gaplessPlayback: true, filterQuality: FilterQuality.medium, errorBuilder: (_, _, _) => const SizedBox()),
      ),
    );
  }
}
