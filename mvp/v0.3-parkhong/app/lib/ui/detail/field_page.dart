import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/result.dart';
import '../../domain/senior_rules.dart';
import '../../domain/support.dart';
import '../../domain/util.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../setup/summary_page.dart';
import '../theme.dart';
import 'rows.dart';

/// 분야 하나의 지원을 모두 보는 화면. 마감된 지원('closed')도 여기서 봅니다.
class FieldPage extends StatelessWidget {
  const FieldPage(this.field, {super.key});
  final String field;

  @override
  Widget build(BuildContext context) {
    final r = AppScope.of(context).result!, info = infoOf(field), z = r.large ? 1.1 : 1.0;
    if (field == 'closed') {
      return DetailFrame(
          color: info.card, title: info.name, subtitle: '지난 신청 시기를 보고 미리 준비하세요.', z: z, children: [
            if (r.hard.isNotEmpty) Section('답한 내용으로는 어려워 보여요', z: z, children: [SupportRows(r.hard, showVerdict: false, z: z)]),
            if (r.closed.isNotEmpty) SoftCard(child: SupportRows(stableSorted(r.closed, (a, b) => _again(a, r.today) - _again(b, r.today)), showVerdict: false, showWhen: true, z: z)),
          ]);
    }
    final items = r.inField(field), loans = r.loansOf(field), todos = r.todosOf(field);
    final ranked = r.rank.where((x) => x.field == field).firstOrNull;
    final subtitle = ranked != null && ranked.bySituation
        ? ranked.why
        : field == 'culture'
            ? '쉬는 날 가 볼 곳'
            : items.isEmpty
                ? '지금은 보여드릴 지원이 없어요'
                : '살펴볼 지원 ${items.length}건';
    return DetailFrame(color: info.card, title: info.name, subtitle: subtitle, z: z, children: [
      if (todos.isNotEmpty) Section('${stageNames[r.stage!]} 할 일', z: z, children: [TodoList(todos, z: z)]),
      if (items.isNotEmpty && field != 'culture' && todos.isEmpty)
        Padding(padding: const EdgeInsets.fromLTRB(4, 0, 4, 12), child: Words('받은 지원은 내 계획에 담고 "받았어요"를 고르면 따로 모여요.', style: ts(14, color: C.sub, z: z))),
      ..._groups(r, items, z),
      if (loans.isNotEmpty) Section(loanTitle(loans), z: z, children: [SupportRows(loans, showVerdict: false, z: z)]),
      if (items.isEmpty && loans.isEmpty) ...[
        Words(field == 'move' ? '교통 분야는 아직 준비하고 있어요.' : '지금 고른 조건에 맞는 ${info.name} 지원이 없어요. 상황이 바뀌면 조건을 바꿔 다시 볼 수 있어요.', style: ts(16, z: z)),
        const SizedBox(height: 20),
        BigButton('조건 바꾸기', onTap: () => Navigator.push(context, SummaryPage.route())),
      ],
    ]);
  }

  /// 지난해 열린 날이 다시 돌아오기까지 며칠인지. 곧 열릴 것 같은 지원을 앞에 두려고 셉니다. 열린 날을 모르면 맨 뒤.
  static int _again(Support x, DateTime today) => x.opens.map((d) {
        final next = DateTime(today.year, d.month, d.day);
        return daysBetween(today, next.isBefore(today) ? DateTime(today.year + 1, d.month, d.day) : next);
      }).fold(999, min);

  List<Widget> _groups(Result r, List<Support> items, double z) {
    if (items.isEmpty) return const [];
    if (field == 'culture') return [Section('볼 수 있는 행사 ${items.length}개', z: z, children: [SupportRows(items, z: z)])];
    if (field == 'senior') {
      return [
        for (final g in seniorGroups)
          if (stableSorted(items.where((x) => x.group == g), (a, b) => (a.elsewhere ? 1 : 0) - (b.elsewhere ? 1 : 0)) case final list when list.isNotEmpty)
            Section(g, z: z, children: [SupportRows(list, showWho: false, z: z)]),
      ];
    }
    if (field == 'extra') {
      return [
        for (final g in {for (final x in items) x.group}) Section('$g ${items.where((x) => x.group == g).length}건', z: z, children: [SupportRows([for (final x in items) if (x.group == g) x], z: z)]),
      ];
    }
    return [
      for (final v in const [Verdict.ok, Verdict.check])
        if (items.where((x) => x.verdict == v).toList() case final list when list.isNotEmpty) Section(v.long, z: z, children: [SupportRows(list, showVerdict: false, z: z)]),
    ];
  }
}

/// 곧 끝나는 지원.
class EndingPage extends StatelessWidget {
  const EndingPage({super.key});

  @override
  Widget build(BuildContext context) {
    final r = AppScope.of(context).result!, z = r.large ? 1.1 : 1.0;
    return DetailFrame(
      color: C.apricot,
      title: r.endingTitle,
      subtitle: '${r.ending.length}건이에요. 끝난 뒤에 또 하는지는 확인이 필요해요.',
      z: z,
      // 먼저 끝나는 것부터. 같은 날이면 맞아 보이는 것이 앞에 옵니다.
      children: [SoftCard(child: SupportRows(stableSorted(stableSorted(r.ending, compareVerdict), (a, b) => a.endsOn!.compareTo(b.endsOn!)), endsFrom: r.today, z: z))],
    );
  }
}
