import 'dart:convert';

import 'package:http/http.dart' as http;

import '../domain/catalog.dart';

/// AI 점검 서버의 주소. AI 키는 서버에만 두고 앱에는 넣지 않습니다.
/// 연결할 때: --dart-define=REVIEW_URL=https://서버주소/api/review
/// 웹에서 앱과 서버를 한곳에 올렸으면 --dart-define=REVIEW_URL=/api/review 처럼 주소의 뒷부분만 적습니다.
const reviewUrl = String.fromEnvironment('REVIEW_URL');

/// 이 시간이 지나면 규칙 점검을 보여줍니다. (팀 챗봇은 4~12초 걸린 기록이 있음)
const aiWaitSeconds = 15;
const aiTimeout = Duration(seconds: aiWaitSeconds);

typedef AskAi = Future<Object?> Function(Json request);

/// 주소가 https가 아니면 AI를 쓰지 않습니다. (내 컴퓨터에서 시험할 때의 localhost는 예외)
AskAi? askAiAt(String url, {http.Client? client, Uri? here}) {
  final uri = url.startsWith('/') ? (here ?? Uri.base).resolve(url) : Uri.tryParse(url);
  if (uri == null || !(uri.isScheme('https') || const ['localhost', '127.0.0.1'].contains(uri.host))) return null;
  return (request) async {
    final c = client ?? http.Client();
    try {
      final res = await c.post(uri, headers: const {'content-type': 'application/json'}, body: jsonEncode(request)).timeout(aiTimeout);
      return res.statusCode == 200 ? jsonDecode(utf8.decode(res.bodyBytes)) : null;
    } finally {
      if (client == null) c.close();
    }
  };
}
