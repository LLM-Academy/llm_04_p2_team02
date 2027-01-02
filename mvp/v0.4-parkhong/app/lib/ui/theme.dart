import 'package:material_ui/material_ui.dart';

/// 앱 이름과 그 풀이. "광주청년클릭"을 줄여 "광클"입니다.
const appName = '광클', appNameMeaning = '(광주청년클릭)';

/// 부드러운 카드: 크림색 바탕, 흰 카드와 파스텔 카드, 수달 털색의 갈색 버튼.
abstract final class C {
  /// 누르는 것의 색: 큰 버튼, 고른 표시, 진행 막대. 위에는 onStrong을 놓습니다.
  static const strong = Color(0xff7d5140), onStrong = Color(0xffffffff);

  static const ink = Color(0xff1b1a1f), sub = Color(0xff5d5862), line = Color(0xffe9e1cf);

  /// 바탕은 옅은 물들임([PageShade])이고, paper는 한 가지 색으로만 칠해야 하는 곳에 씁니다.
  static const paper = Color(0xfff8f2e3), card = Color(0xfffffdf7);
  static const blue = Color(0xff2a55b0), blueBg = Color(0xffe0e9fa), amber = Color(0xff7a5200), amberBg = Color(0xffffedbd);

  /// 고른 칸. 갈색 테두리와 함께 씁니다.
  static const picked = Color(0xfffff0be);

  /// 오늘의 추천과 내 계획. 메인화면에서 가장 먼저 보이는 밝은 색입니다.
  static const top = Color(0xffffdc6b);

  // 파스텔 카드. 위에는 검은 글과 흰 동그라미를 놓습니다.
  static const sky = Color(0xffa5c2ee), mint = Color(0xffa6dcc4), lilac = Color(0xffcfb0ef), coral = Color(0xffffb59c), apricot = Color(0xfffdd389);
  static const pink = Color(0xfff9bdd6), rose = Color(0xfff5aaa6), lime = Color(0xffd3dc8e), aqua = Color(0xffa9dbe6), plain = Color(0xffebe4d4);

  /// 뜻 없이 차례로 돌려 쓰는 파스텔.
  static const soft = [pink, sky, mint, coral, lilac, apricot, aqua, rose, lime];

  static const gray = Color(0xffe6dfcf), grayInk = Color(0xff45414b), quote = Color(0xfff6efde), dash = Color(0xffc9bc9c), boxLine = Color(0xffa99f88);
}

class FieldInfo {
  const FieldInfo(this.name, this.icon, this.card, this.deep);
  final String name, icon;

  /// 타일과 카드의 색, 흰 바탕에 쓰는 작은 글의 색.
  final Color card, deep;
}

const fieldInfo = <String, FieldInfo>{
  'home': FieldInfo('주거', 'home', C.sky, C.blue),
  'money': FieldInfo('금융·혜택', 'money', C.mint, Color(0xff006256)),
  'job': FieldInfo('일자리', 'job', C.lilac, Color(0xff6b3fa0)),
  'culture': FieldInfo('문화', 'ticket', C.coral, Color(0xff9a3412)),
  'family': FieldInfo('가족·육아', 'baby', C.pink, Color(0xff973462)),
  'shop': FieldInfo('소상공인', 'store', C.apricot, C.amber),
  'move': FieldInfo('교통', 'train', C.aqua, Color(0xff14606e)),
  'senior': FieldInfo('노인복지', 'senior', C.rose, Color(0xff9b2f33)),
  'extra': FieldInfo('상황별 혜택', 'star', C.lime, Color(0xff4f5a1c)),
  'plan': FieldInfo('내 계획', 'clip', C.top, C.ink),
  'today': FieldInfo('오늘의 추천', 'star', C.top, C.ink),
  'closed': FieldInfo('마감된 지원', 'closed', C.plain, C.grayInk),
};
FieldInfo infoOf(String field) => fieldInfo[field] ?? fieldInfo['closed']!;

ThemeData appTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: C.top, surface: C.paper, onSurface: C.ink, primary: C.strong);
  return ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: C.paper,
    fontFamily: 'Pretendard',
    textTheme: const TextTheme(bodyMedium: TextStyle(fontSize: 16, height: 1.45, color: C.ink)),
    splashFactory: InkSparkle.splashFactory,
    datePickerTheme: const DatePickerThemeData(backgroundColor: C.card),
    timePickerTheme: const TimePickerThemeData(backgroundColor: C.card),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: const Color(0xff3f2c25),
      actionTextColor: C.top,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
    ),
    dialogTheme: const DialogThemeData(backgroundColor: C.card),
    checkboxTheme: CheckboxThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6))),
  );
}

const w600 = FontWeight.w600, w700 = FontWeight.w700;

/// 글 모양을 짧게 적기 위한 도구. [z]는 65세가 넘는 사용자에게 글자를 키우는 배율.
TextStyle ts(double size, {FontWeight weight = FontWeight.w400, Color? color, double height = 1.45, double spacing = 0, double z = 1}) =>
    TextStyle(fontSize: size * z, fontWeight: weight, color: color, height: height, letterSpacing: spacing);
