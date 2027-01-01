import 'package:material_ui/material_ui.dart';

import '../../domain/daily.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../setup/controls.dart';
import '../theme.dart';
import 'rows.dart';

const _weekdays = ['월', '화', '수', '목', '금', '토', '일'];

String timeText(int hour, int minute) => '${hour < 12 ? '오전' : '오후'} ${hour % 12 == 0 ? 12 : hour % 12}시${minute == 0 ? '' : ' $minute분'}';

/// 알림: 켜고 끄기, 시간, 언제 받을지, 앞으로 보낼 메시지 미리 보기.
class AlarmPage extends StatelessWidget {
  const AlarmPage({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), a = state.alarm, z = state.result!.large ? 1.1 : 1.0, supported = state.alarms.supported;
    final week = state.upcoming(7);

    Future<void> turn(bool on) async {
      final messenger = ScaffoldMessenger.of(context);
      if (await state.setAlarm(on: on)) return;
      messenger
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Words('폰 설정에서 이 앱의 알림을 허용해 주세요.')));
    }

    Future<void> pickTime() async {
      final t = await showTimePicker(context: context, initialTime: TimeOfDay(hour: a.hour, minute: a.minute));
      if (t != null) await state.setAlarm(hour: t.hour, minute: t.minute);
    }

    return DetailFrame(color: C.plain, title: '알림', subtitle: '정한 시간에 확인할 것을 알려드려요.', z: z, children: [
      if (!supported) ...[
        NoticeBox('이 기기에서는 알림을 보낼 수 없어요', const ['폰에 설치한 앱에서 켤 수 있어요. 여기서는 어떤 메시지가 가는지 미리 볼 수 있어요.'], z: z),
        const SizedBox(height: 12),
      ],
      Material(
        color: C.card,
        clipBehavior: Clip.antiAlias,
        borderRadius: BorderRadius.circular(20),
        child: Column(children: divided([
          if (supported)
            MergeSemantics(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 10, 6),
                child: Row(children: [Expanded(child: Words('알림 받기', style: ts(16.5, weight: w600, z: z))), Switch(value: a.on, activeTrackColor: C.strong, onChanged: turn)]),
              ),
            ),
          Tappable(
            onTap: pickTime,
            child: Container(
              constraints: const BoxConstraints(minHeight: 56),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(children: [
                Expanded(child: Words('알림 시간', style: ts(16.5, weight: w600, z: z))),
                Words(timeText(a.hour, a.minute), style: ts(16.5, weight: w700, color: C.blue, z: z)),
                const LineIcon('next', size: 18, color: C.sub),
              ]),
            ),
          ),
        ])),
      ),
      const SizedBox(height: 12),
      Section('언제 받을까요?', z: z, children: [
        Choices(options: [for (final w in AlarmWhen.values) (w.name, w.text)], value: a.when.name, columns: 2, onChanged: (v) => state.setAlarm(when: AlarmWhen.values.byName(v))),
        const SizedBox(height: 8),
        Words(a.when.hint, style: ts(14.5, color: C.sub, z: z)),
      ]),
      Section('앞으로 7일 미리 보기', z: z, children: [
        Words('그동안 아무것도 누르지 않았을 때예요. 앱에서 답하면 바뀌어요.', style: ts(14.5, color: C.sub, z: z)),
        const SizedBox(height: 4),
        if (week.isEmpty) Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Words('보낼 메시지가 없어요.', style: ts(16, z: z))),
        ...divided([
          for (final m in week)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 11),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: 66 * z, child: Words(m.day == state.today ? '오늘' : '${m.day.month}/${m.day.day} ${_weekdays[m.day.weekday - 1]}', style: ts(14.5, weight: w600, color: C.sub, z: z))),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Words(m.title, style: ts(15.5, weight: w700, height: 1.35, z: z)), Words(m.body, style: ts(15, height: 1.4, z: z))]),
                ),
              ]),
            ),
        ]),
      ]),
      if (supported && a.on && week.isNotEmpty) LinkButton('지금 한 번 보내 보기', onTap: () => state.alarms.showNow(week.first)),
      Words('건강이나 가족과 관련된 지원은 잠금 화면에 이름이 보이지 않게 보내요. 앱을 2주 동안 열지 않으면 알림도 멈춰요.', style: ts(14, color: C.sub, z: z)),
    ]);
  }
}
