import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../common.dart';
import '../otter.dart';
import '../screen.dart';
import '../theme.dart';

/// 시작 화면: 앱 이름, 무엇을 해 주는지 적은 보라색 카드, 시작 버튼. 카드가 화면을 채우고 수달이 손을 흔듭니다.
class StartScreen extends StatelessWidget {
  const StartScreen({super.key, required this.title, required this.subtitle, required this.button});
  final String title, subtitle;
  final Widget button;

  @override
  Widget build(BuildContext context) {
    final screen = Screen.of(context), side = screen.side, low = screen.low;
    return PageBody(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Expanded(
          child: LayoutBuilder(
            builder: (context, box) => SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(side, low ? 12 : 20, side, 0),
              child: FillBetween(
                height: box.maxHeight - (low ? 12 : 20),
                top: Padding(
                  padding: EdgeInsets.only(left: 4, bottom: low ? 8 : 16),
                  child: Words(appName, tail: appNameMeaning.replaceAll(RegExp('[()]'), ''), tailStyle: ts(15, height: 1.3, color: C.sub), style: ts(25, weight: w700, height: 1.3, spacing: -.5)),
                ),
                middle: _card(context, box.maxHeight, screen),
                bottom: const SizedBox(),
              ),
            ),
          ),
        ),
        Padding(padding: EdgeInsets.fromLTRB(side, low ? 10 : 20, side, low ? 12 : 18), child: button),
      ]),
    );
  }

  Widget _card(BuildContext context, double height, Screen screen) {
    final scale = MediaQuery.textScalerOf(context).scale(16) / 16;
    final text = Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      Semantics(header: true, child: Words(title, style: ts(screen.wide ? 32 : 28, weight: w700, height: 1.36, spacing: -.7))),
      const SizedBox(height: 12),
      Words(subtitle, style: ts(16, height: 1.55)),
    ]);
    if (screen.low) {
      return SoftCard(
        color: C.lilac,
        radius: 28,
        padding: const EdgeInsets.fromLTRB(24, 18, 20, 0),
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Expanded(child: Padding(padding: EdgeInsets.only(bottom: max(18, (height - 53 - 176 * scale) / 2)), child: text)),
          OtterImage(Otter.hello, height: max(110, height - 110)),
        ]),
      );
    }
    // 글 아래에 남는 자리만큼 수달을 크게 세웁니다. 자리가 거의 없으면(작은 화면의 큰 글자) 글만 둡니다.
    final room = height - 310 * scale;
    return SoftCard(
      color: C.lilac,
      radius: 28,
      padding: const EdgeInsets.fromLTRB(24, 26, 16, 0),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Padding(padding: EdgeInsets.only(bottom: room < 90 ? 24 : 16), child: text),
        if (room >= 90) Align(alignment: Alignment.bottomRight, heightFactor: 1, child: OtterImage(Otter.hello, height: min(room, screen.wide ? 380 : 240))),
      ]),
    );
  }
}
