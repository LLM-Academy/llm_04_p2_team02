import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../domain/json.dart';

/// 이용자의 기기에만 두는 저장소. 밖으로 보내지 않습니다.
abstract interface class Store {
  Json? read();
  Future<void> write(Json data);
  Future<void> clear();

  /// 프로필 사진 (PNG). 고른 내용과 함께 [clear]로 지웁니다.
  Uint8List? readPhoto();
  Future<void> writePhoto(Uint8List? png);

  /// 받아 둔 지원 자료. 개인 정보가 아니라서 [clear]로 지우지 않습니다.
  Json? readData();
  Future<void> writeData(Json data);
}

class DeviceStore implements Store {
  DeviceStore._(this._prefs);
  final SharedPreferencesWithCache _prefs;
  static const _key = 'gwangcle.v1', _dataKey = 'gwangcle.data', _photoKey = 'gwangcle.photo';

  /// 브라우저가 저장을 막아 두었으면 null. 그래도 앱은 저장 없이 쓸 수 있습니다.
  static Future<DeviceStore?> open() async {
    try {
      return DeviceStore._(await SharedPreferencesWithCache.create(cacheOptions: const SharedPreferencesWithCacheOptions(allowList: {_key, _dataKey, _photoKey})));
    } on Object catch (e) {
      debugPrint('저장소를 열지 못함: $e');
      return null;
    }
  }

  Json? _get(String key) {
    final text = _prefs.getString(key);
    return text == null ? null : jsonDecode(text) as Json;
  }

  @override
  Json? read() => _get(_key);

  @override
  Json? readData() => _get(_dataKey);

  @override
  Future<void> writeData(Json data) => _prefs.setString(_dataKey, jsonEncode(data));

  @override
  Future<void> write(Json data) => _prefs.setString(_key, jsonEncode(data));

  @override
  Future<void> clear() async {
    await _prefs.remove(_key);
    await _prefs.remove(_photoKey);
  }

  @override
  Uint8List? readPhoto() {
    final text = _prefs.getString(_photoKey);
    return text == null ? null : base64Decode(text);
  }

  @override
  Future<void> writePhoto(Uint8List? png) => png == null ? _prefs.remove(_photoKey) : _prefs.setString(_photoKey, base64Encode(png));
}
