import 'package:material_ui/material_ui.dart';

import '../state/app_state.dart';
import 'common.dart';

/// 홍경석 "광주 청년 정책 찾기". 고른 조건은 넘기지 않습니다.
const chatUrl = 'https://llm04p2team02-hong-eight.vercel.app/';

/// 브라우저나 전화 앱을 열고, 열지 못하면 직접 쓸 수 있게 주소를 보여줍니다.
Future<void> openLink(BuildContext context, String uri) async {
  final messenger = ScaffoldMessenger.of(context);
  if (await AppScope.read(context).openUri(uri)) return;
  final phone = uri.startsWith('tel:');
  messenger
    ..clearSnackBars()
    ..showSnackBar(SnackBar(content: Words(phone ? '전화 앱을 열지 못했어요. ${uri.substring(4)}로 걸어 주세요.' : '열지 못했어요. 주소: $uri')));
}
