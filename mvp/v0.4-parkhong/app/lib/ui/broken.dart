import 'package:flutter/widgets.dart';

/// 화면의 한 부분을 그리다가 뜻밖의 오류가 났을 때, 회색 네모 대신 보여줄 안내.
/// 어떤 상황에서도 그려져야 하므로 앱의 테마나 다른 위젯에 기대지 않습니다.
class BrokenPart extends StatelessWidget {
  const BrokenPart({super.key});

  @override
  Widget build(BuildContext context) => const Directionality(
        textDirection: TextDirection.ltr,
        child: ColoredBox(
          color: Color(0xfffcf0d3),
          child: Center(
            child: Padding(
              padding: EdgeInsets.all(12),
              child: Text(
                '이 부분을 보여주지 못했어요.\n앱을 닫았다가 다시 열어 주세요.',
                textAlign: TextAlign.center,
                overflow: TextOverflow.fade,
                style: TextStyle(fontFamily: 'Pretendard', fontSize: 15, height: 1.45, fontWeight: FontWeight.w400, color: Color(0xff7a5200), decoration: TextDecoration.none),
              ),
            ),
          ),
        ),
      );
}
