import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../domain/json.dart';

/// 새 자료를 받을 주소. 웹에서는 앱과 같은 곳에서, 폰에서는 배포한 웹 주소에서 받습니다.
/// 바꾸려면: flutter run --dart-define=DATA_URL=https://주소/data/update.json
const _dataUrl = String.fromEnvironment('DATA_URL', defaultValue: 'https://gwangju-app-3.vercel.app/data/update.json');
const _maxBytes = 4000000;

typedef FetchUpdate = Future<Json?> Function();

FetchUpdate updateFrom({http.Client? client, Uri? url}) => _from('update.json', client, url);

/// 공공데이터에서 찾은 혜택의 목록. 새 자료와 같은 곳에 있습니다.
FetchUpdate benefitsFrom({http.Client? client, Uri? url}) => _from('benefits.json', client, url);

FetchUpdate _from(String file, http.Client? client, Uri? url) => () async {
      final target = url ?? (kIsWeb && !const bool.hasEnvironment('DATA_URL') ? Uri.base.resolve('data/$file') : Uri.parse(_dataUrl).resolve(file));
      final c = client ?? http.Client();
      try {
        final res = await c.get(target).timeout(const Duration(seconds: 12));
        if (res.statusCode != 200 || res.bodyBytes.length > _maxBytes) return null;
        return jsonDecode(utf8.decode(res.bodyBytes)) as Json;
      } on Object catch (e) {
        debugPrint('$file을 받지 못함: $e'); // 인터넷이 없어도 있던 자료로 그대로 씁니다.
        return null;
      } finally {
        if (client == null) c.close();
      }
    };
