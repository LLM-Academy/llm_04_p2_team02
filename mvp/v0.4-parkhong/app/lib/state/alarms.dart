import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest.dart' as zones;
import 'package:timezone/timezone.dart' as tz;

import '../domain/daily.dart';

/// 폰 알림. 메시지는 앱이 미리 만들어 폰에 맡겨 두므로 서버가 필요 없습니다.
abstract interface class Alarms {
  /// 이 기기에서 정한 시간에 알림을 보낼 수 있는지. 웹 브라우저는 예약 알림을 지원하지 않습니다.
  bool get supported;

  /// 알림을 보내도 되는지 이용자에게 묻습니다.
  Future<bool> askPermission();

  /// 맡겨 둔 알림을 모두 지우고 새로 맡깁니다.
  Future<void> replace(List<DayMessage> messages, {required int hour, required int minute});

  /// 바로 보내 봅니다.
  Future<void> showNow(DayMessage message);
}

class PhoneAlarms implements Alarms {
  PhoneAlarms._(this._plugin);
  final FlutterLocalNotificationsPlugin _plugin;

  static const _details = NotificationDetails(
    android: AndroidNotificationDetails('check', '확인할 지원', channelDescription: '마감, 결과 발표, 하던 신청을 정한 시간에 알려드려요.', importance: Importance.high, priority: Priority.high),
    iOS: DarwinNotificationDetails(),
  );

  static bool get _isPhone => !kIsWeb && const [TargetPlatform.android, TargetPlatform.iOS].contains(defaultTargetPlatform);

  /// [onTap]은 알림을 눌렀을 때. 알림을 눌러서 앱이 켜졌으면 두 번째 값이 true입니다.
  static Future<(Alarms, bool)> open(VoidCallback onTap) async {
    if (!_isPhone) return (const NoAlarms(), false);
    final plugin = FlutterLocalNotificationsPlugin();
    try {
      zones.initializeTimeZones();
      await plugin.initialize(
        settings: const InitializationSettings(
          android: AndroidInitializationSettings('ic_notify'),
          // 허락은 이용자가 알림을 켤 때 묻습니다.
          iOS: DarwinInitializationSettings(requestAlertPermission: false, requestBadgePermission: false, requestSoundPermission: false),
        ),
        onDidReceiveNotificationResponse: (_) => onTap(),
      );
      final launch = await plugin.getNotificationAppLaunchDetails();
      return (PhoneAlarms._(plugin), launch?.didNotificationLaunchApp ?? false);
    } on Exception catch (e) {
      // 알림이 안 되더라도 앱은 켜져야 합니다.
      debugPrint('알림을 준비하지 못함: $e');
      return (const NoAlarms(), false);
    }
  }

  @override
  bool get supported => true;

  @override
  Future<bool> askPermission() async =>
      await switch (defaultTargetPlatform) {
        TargetPlatform.android => _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission(),
        _ => _plugin.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()?.requestPermissions(alert: true, badge: true, sound: true),
      } ??
      false;

  @override
  Future<void> replace(List<DayMessage> messages, {required int hour, required int minute}) async {
    await _plugin.cancelAll();
    final seoul = tz.getLocation('Asia/Seoul'), now = tz.TZDateTime.now(seoul);
    for (final (i, m) in messages.indexed) {
      final at = tz.TZDateTime(seoul, m.day.year, m.day.month, m.day.day, hour, minute);
      if (!at.isAfter(now)) continue;
      await _plugin.zonedSchedule(
        id: i + 1,
        title: m.title,
        body: m.body,
        scheduledDate: at,
        notificationDetails: _details,
        // 몇 분 늦을 수 있지만, 따로 허락을 받지 않아도 되는 방식입니다.
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      );
    }
  }

  @override
  Future<void> showNow(DayMessage m) => _plugin.show(id: 0, title: m.title, body: m.body, notificationDetails: _details);
}

/// 웹과 컴퓨터. 무엇을 보낼지 미리 볼 수만 있습니다.
class NoAlarms implements Alarms {
  const NoAlarms();

  @override
  bool get supported => false;
  @override
  Future<bool> askPermission() async => false;
  @override
  Future<void> replace(List<DayMessage> messages, {required int hour, required int minute}) async {}
  @override
  Future<void> showNow(DayMessage message) async {}
}
