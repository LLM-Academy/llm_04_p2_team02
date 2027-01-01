import 'package:material_ui/material_ui.dart';

import '../../state/app_state.dart';
import '../common.dart';
import '../theme.dart';

/// 날짜를 고릅니다. 이미 넣은 날([now])이 있으면 지울지 먼저 묻습니다. 그냥 닫으면 첫 값이 false이고, 지우면 (true, null)입니다.
Future<(bool, DateTime?)> askDay(BuildContext context, {required String name, DateTime? now}) async {
  final today = AppScope.read(context).today;
  if (now != null) {
    final change = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: C.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Words(name, style: ts(20, weight: w700, height: 1.35)),
        content: Words('${now.month}월 ${now.day}일로 넣어 두었어요.', style: ts(16)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Words('날짜 지우기', style: ts(16, weight: w600, color: C.sub))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Words('다른 날 고르기', style: ts(16, weight: w700, color: C.blue))),
        ],
      ),
    );
    if (change == null || !context.mounted) return (false, null);
    if (!change) return (true, null);
  }
  final last = DateTime(today.year + 1, today.month, today.day);
  final day = await showDatePicker(context: context, initialDate: now != null && !now.isBefore(today) && !now.isAfter(last) ? now : today, currentDate: today, firstDate: today, lastDate: last);
  return (day != null, day);
}
