import 'package:material_ui/material_ui.dart';

import '../../domain/progress.dart';
import '../../domain/result.dart';
import '../../domain/support.dart';
import '../../domain/util.dart';
import '../../state/app_state.dart';
import '../../state/brief.dart';
import '../benefits.dart';
import '../common.dart';
import '../detail/field_page.dart';
import '../detail/item_page.dart';
import '../detail/plan_page.dart';
import '../detail/rows.dart';
import '../theme.dart';
import 'tiles.dart';

/// 분야마다 먼저 보이는 수. 하나만 남을 때는 그냥 다 보입니다.
const _keep = 4;

/// 리스트로 보기: 곧 끝나는 지원 → 추천 순서대로 분야 → 다른 분야.
class SupportList extends StatefulWidget {
  const SupportList({super.key, required this.header, required this.foot, required this.z});
  final Widget header, foot;
  final double z;

  @override
  State<SupportList> createState() => _SupportListState();
}

class _SupportListState extends State<SupportList> {
  final _more = <String>{};
  double get z => widget.z;

  void _go(Widget page) => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => page));

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, now = r.now;
    final ok = now.where((x) => x.verdict == Verdict.ok).length;
    final order = [for (final x in r.rank) x.field];
    final loanOnly = [for (final f in supportFields) if (!order.contains(f) && r.loansOf(f).isNotEmpty) f];
    final left = [for (final f in r.others) if (f == 'closed' || r.loansOf(f).isEmpty) f];
    return CustomScrollView(key: const PageStorageKey('list'), slivers: [
      SliverPadding(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
        sliver: SliverList.list(children: [
          widget.header,
          const SizedBox(height: 8),
          Semantics(header: true, child: Words('살펴볼 지원 ${now.length}건', style: ts(20, weight: w700, height: 1.35, z: z))),
          Words('맞아 보여요 $ok · 확인 필요 ${now.length - ok}', style: ts(14, color: C.sub, z: z)),
          if (topTile(state) case final top?) ...[
            const SizedBox(height: 10),
            if (top == 'plan')
              _bar(C.top, '', '내 계획 · ${briefOf(state, top).value}', state.active.length, const PlanPage())
            else
              _bar(C.top, '', '${briefOf(state, top).label} · ${briefOf(state, top).value}', 0, ItemPage(state.todayPick!.item.id), icon: state.todayPick!.item.icon),
          ],
          if (r.ending.isNotEmpty) ...[
            const SizedBox(height: 10),
            _bar(C.card, r.daysLeft == 0 ? '오늘' : 'D-${r.daysLeft}', r.endingSameDay ? '끝나는 지원' : '곧 끝나는 지원', r.ending.length, const EndingPage(), day: addDays(r.today, r.daysLeft)),
          ],
        ]),
      ),
      for (final f in [...order, ...loanOnly]) _field(state, f),
      if (left.isNotEmpty)
        _section(infoOf('closed'), '다른 분야', '', icon: 'tiles', children: [
          ...divided([
            for (final f in left)
              Tappable(
                onTap: () => _go(FieldPage(f)),
                child: Container(
                  constraints: BoxConstraints(minHeight: 54 * z),
                  child: Row(children: [Expanded(child: Words(infoOf(f).name, style: ts(16, weight: w600, z: z))), Words(otherText(state, f), style: ts(14, weight: w600, color: C.sub, z: z))]),
                ),
              ),
          ]),
        ]),
      SliverPadding(padding: const EdgeInsets.fromLTRB(16, 20, 16, 28), sliver: SliverList.list(children: [BenefitsCard(z: z), const SizedBox(height: 18), widget.foot])),
    ]);
  }

  Widget _bar(Color color, String lead, String title, int count, Widget page, {DateTime? day, String icon = 'clip'}) => Tappable(
        onTap: () => _go(page),
        color: color,
        radius: 20,
        child: Container(
          constraints: BoxConstraints(minHeight: 58 * z),
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 6),
          child: Row(children: [
            if (day == null) IconTile(icon, size: 36 * z) else DayPill(day, z: z),
            const SizedBox(width: 12),
            Expanded(child: Words(title, style: ts(15, weight: w600, height: 1.3, z: z))),
            const SizedBox(width: 6),
            if (lead.isNotEmpty) Padding(padding: const EdgeInsets.only(right: 10), child: Words(lead, style: ts(16, weight: w700, z: z))),
            if (count > 0) Words('$count건', style: ts(15, weight: w700, z: z)),
            const LineIcon('next', size: 18, stroke: 2.2),
          ]),
        ),
      );

  /// 분야 색의 머리가 있는 흰 카드. 내리는 동안 머리는 위에 붙어 있습니다.
  Widget _section(FieldInfo info, String name, String count, {String? icon, String small = '', required List<Widget> children}) => SliverPadding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
        sliver: DecoratedSliver(
          decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(20)),
          sliver: SliverMainAxisGroup(slivers: [
            PinnedHeaderSliver(
              child: Semantics(
                header: true,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
                  decoration: BoxDecoration(color: info.card, borderRadius: const BorderRadius.vertical(top: Radius.circular(20))),
                  child: Row(children: [
                    IconTile(icon ?? info.icon, size: 34 * z),
                    const SizedBox(width: 11),
                    Expanded(
                      child: Words(name, tail: small, tailStyle: ts(14, z: z), style: ts(17, weight: w700, z: z)),
                    ),
                    Words(count, style: ts(15, weight: w600, z: z)),
                  ]),
                ),
              ),
            ),
            SliverPadding(padding: const EdgeInsets.fromLTRB(14, 2, 14, 4), sliver: SliverList.list(children: children)),
          ]),
        ),
      );

  /// 접어 둔 것의 수. 대출은 지원 건수에 넣지 않으므로 따로 셉니다.
  String _rest(String f, int more, List<Support> loans) => [
        if (more > 0) '$more${f == 'culture' ? '개' : '건'}',
        if (loans.isNotEmpty) '${loans.every((x) => x.loan == Loan.repay) ? '대출' : '대출 등'} ${loans.length}건',
      ].join(' · ');

  Widget _field(AppState state, String f) {
    final r = state.result!, info = infoOf(f), items = r.inField(f), loans = r.loansOf(f), todos = r.todosOf(f), total = items.length + loans.length;
    final cut = !_more.contains(f) && total > _keep + 1;
    // 모두 한 분의 지원이면 제목에 한 번만 적습니다.
    final who = items.isNotEmpty && items.every((x) => x.who == items.first.who) ? items.first.who : '';
    return _section(
      info,
      info.name,
      f == 'culture' ? '행사 ${items.length}개' : items.isEmpty ? '' : '${items.length}건',
      small: who,
      children: [
        if (todos.isNotEmpty) ...[TodoList(todos, z: z), const Divider(height: 1, color: C.line)],
        ...divided([for (final x in cut ? items.take(_keep) : items) SupportLine(x, z: z, showWho: who.isEmpty)]),
        if (!cut && loans.isNotEmpty) ...[
          Container(
            padding: const EdgeInsets.only(top: 14, bottom: 2),
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: C.line))),
            child: Words(loanTitle(loans), style: ts(14.5, weight: w700, color: C.sub, z: z)),
          ),
          ...divided([for (final x in loans) SupportLine(x, z: z, showWho: who.isEmpty)]),
        ],
        if (cut)
          Container(
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: C.line))),
            child: Tappable(
              onTap: () => setState(() => _more.add(f)),
              child: Container(
                constraints: const BoxConstraints(minHeight: 50),
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Flexible(child: Words('${_rest(f, items.length - _keep, loans)} 더 보기', style: ts(15, weight: w600, color: C.sub, z: z))),
                  const SizedBox(width: 4),
                  const LineIcon('down', size: 18, stroke: 2.2, color: C.sub),
                ]),
              ),
            ),
          ),
      ],
    );
  }
}

/// 리스트의 지원 한 줄.
class SupportLine extends StatelessWidget {
  const SupportLine(this.item, {super.key, required this.z, this.showWho = false});
  final Support item;
  final double z;
  final bool showWho;

  @override
  Widget build(BuildContext context) {
    final x = item, state = AppScope.of(context), got = state.isGot(x), picked = state.isPicked(x);
    final (color, text) = x.aside
        ? (C.amber, x.loan.short)
        : got
            ? (C.blue, '받았어요')
            : (x.verdict == Verdict.ok ? C.blue : C.amber, x.mark);
    return Tappable(
      onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id))),
      child: Container(
        constraints: BoxConstraints(minHeight: 58 * z),
        padding: const EdgeInsets.symmetric(vertical: 9),
        child: Row(children: [
          IconTile(x.icon, color: infoOf(x.field).card, size: 40 * z),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words(x.name, tail: [if (showWho && x.who.isNotEmpty) x.who, if (picked) state.progressOf(x)!.stage == Stage.picked ? '담음' : state.progressOf(x)!.stage.text].join(' · '), tailStyle: ts(14, weight: w600, color: infoOf(x.field).deep), style: ts(16, weight: w600, height: 1.35, z: z)),
              Words(x.field == 'culture' ? x.when : x.amount.isNotEmpty ? x.amount : x.get, maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(14.5, height: 1.4, color: C.sub, z: z)),
            ]),
          ),
          if (text.isNotEmpty) ...[const SizedBox(width: 12), Words(text, style: ts(14, weight: w600, color: color, z: z))],
        ]),
      ),
    );
  }
}
