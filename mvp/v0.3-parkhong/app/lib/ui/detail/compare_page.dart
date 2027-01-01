import 'package:material_ui/material_ui.dart';

import '../../domain/support.dart';
import '../../domain/util.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../review/step_frame.dart';
import '../theme.dart';
import 'item_page.dart';
import 'rows.dart';

/// 확인할 것을 처음에 보여주는 수.
const _askShown = 3;

void openCompare(BuildContext context, Support a, Support b) => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ComparePage(a.id, b.id)));

/// 함께 받을 수 없는 지원 둘을 나란히 놓고 받는 것, 조건, 신청 시기를 견줍니다.
/// 어느 것끼리 겹치는지는 자료(팀 표의 "함께 받을 수 없는 번호")에 적힌 것만 씁니다.
class ComparePage extends StatefulWidget {
  const ComparePage(this.a, this.b, {super.key});
  final String a, b;

  @override
  State<ComparePage> createState() => _ComparePageState();
}

class _ComparePageState extends State<ComparePage> {
  bool _all = false;

  @override
  Widget build(BuildContext context) {
    final r = AppScope.of(context).result!, z = r.large ? 1.1 : 1.0, a = r.findOrNull(widget.a), b = r.findOrNull(widget.b);
    if (a == null || b == null) {
      return DetailFrame(
        color: C.plain,
        z: z,
        title: '지금은 비교할 수 없어요',
        children: [Words('조건이나 날짜, 지원 내용이 바뀌어서 둘 중 하나가 내 목록에서 빠졌어요.', style: ts(16, z: z))],
      );
    }
    // 지금 접수하는 것을 왼쪽에 둡니다.
    final both = b.open && !a.open ? [b, a] : [a, b], open = [for (final x in both) if (x.open) x];
    final more = both.any((x) => x.ask.length > _askShown), quoted = [for (final x in both) if (RegExp('중복|함께').hasMatch(x.quote)) x];

    Widget label(String text, {Color color = C.sub}) => Words(text, style: ts(14, weight: w600, height: 1.4, color: color, z: z));
    Widget body(String text, {FontWeight weight = FontWeight.w400}) => Words(text, style: ts(15.5, weight: weight, height: 1.45, z: z));

    return DetailFrame(
      color: C.top,
      z: z,
      title: '같이 못 받는\n지원이에요',
      subtitle: switch (open) {
        [_, _] => '둘 중 하나를 골라야 해요. 나란히 보고 정해 보세요.',
        [final x] => '지금은 ${x.short}만 접수하고 있어요.',
        _ => '지금은 둘 다 접수하고 있지 않아요. 다음에 열릴 때 하나를 고르세요.',
      },
      children: [
        _Beside([for (final x in both) _Head(x, z: z)]),
        for (final (title, cell) in <(String, List<Widget> Function(Support))>[
          ('받는 것', (x) => [
                if (x.amount.isNotEmpty && x.amount != x.get) Words(x.amount, style: ts(18, weight: w700, height: 1.35, spacing: -.3, z: z)),
                body(x.get),
                if (x.aside) label(x.loan.long, color: C.amber),
              ]),
          ('조건', (x) => [
                if (x.hard.isNotEmpty) ...[label('어려워 보여요', color: C.amber), body(x.hard)],
                if (x.yes.isNotEmpty) ...[label('맞는 조건', color: C.blue), for (final t in x.yes) body(t)],
                if (x.ask.isNotEmpty) ...[
                  label('확인할 것 ${x.ask.length}가지', color: C.amber),
                  for (final t in _all ? x.ask : x.ask.take(_askShown)) body(t),
                  if (!_all && x.ask.length > _askShown) label('그 밖에 ${x.ask.length - _askShown}가지'),
                ],
              ]),
          ('신청 시기', (x) => [
                body(x.open ? '지금 접수하고 있어요' : x.closedText, weight: w600),
                body(plainDates(x.when)),
                if (x.endsSoon(r.today)) body(x.endsText(r.today), weight: w700),
              ]),
        ]) ...[
          StepTitle(title),
          _Beside([
            for (final x in both)
              SoftCard(
                padding: const EdgeInsets.fromLTRB(13, 12, 11, 14),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  label(x.short),
                  for (final w in cell(x)) Padding(padding: const EdgeInsets.only(top: 6), child: w),
                ]),
              ),
          ]),
          if (title == '조건' && more) LinkButton(_all ? '확인할 것 줄여서 보기' : '확인할 것 모두 보기', onTap: () => setState(() => _all = !_all)),
        ],
        if (quoted.isNotEmpty) ...[
          const StepTitle('공고에 적힌 문장'),
          for (final x in quoted) SoftCard(color: C.quote, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [label(x.name), body(x.quote)])),
        ],
        const SizedBox(height: 20),
        Words('팀이 공고를 보고 정리한 표에 함께 받을 수 없다고 적힌 것만 알려드려요. 신청하기 전에 담당 기관에 다시 확인하세요. 최종 자격은 담당 기관이 정합니다.', style: ts(14, color: C.sub, z: z)),
      ],
    );
  }
}

/// 둘을 나란히 놓습니다. 한 줄에 글자가 얼마 들어가지 않으면(좁은 화면, 큰 글자) 위아래로 놓습니다.
class _Beside extends StatelessWidget {
  const _Beside(this.children);
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final [a, b] = children;
    return LayoutBuilder(
      builder: (context, box) => box.maxWidth < MediaQuery.textScalerOf(context).scale(16) * 19.5
          ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [a, const SizedBox(height: 8), b])
          : IntrinsicHeight(child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Expanded(child: a), const SizedBox(width: 8), Expanded(child: b)])),
    );
  }
}

/// 맨 위의 이름 카드. 누르면 그 지원의 자세한 화면이 나옵니다.
class _Head extends StatelessWidget {
  const _Head(this.item, {required this.z});
  final Support item;
  final double z;

  @override
  Widget build(BuildContext context) {
    final x = item, info = infoOf(x.field), color = x.open ? (x.verdict == Verdict.ok && x.hard.isEmpty ? C.blue : C.amber) : C.sub;
    return Tappable(
      onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id))),
      color: C.card,
      radius: 20,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(13, 13, 11, 13),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [IconTile(x.icon, color: info.card, size: 40 * z), const Spacer(), const LineIcon('next', size: 18, color: C.sub)]),
          const SizedBox(height: 9),
          Words(x.name, tail: x.who, tailStyle: ts(14, weight: w600, color: info.deep), style: ts(16.5, weight: w700, height: 1.35, z: z)),
          const SizedBox(height: 3),
          Words(!x.open ? x.closedText : x.hard.isNotEmpty ? '어려워 보여요' : x.verdict.long, style: ts(14, weight: w600, height: 1.4, color: color, z: z)),
        ]),
      ),
    );
  }
}

/// 함께 받을 수 없다는 안내와, 비교 화면으로 가는 줄.
class ClashBox extends StatelessWidget {
  const ClashBox({super.key, required this.title, required this.items, required this.pairs, this.other = false, this.z = 1});
  final String title;
  final List<String> items;
  final List<(Support, Support)> pairs;

  /// 한 지원의 화면이라 상대의 이름만 적으면 되는지.
  final bool other;
  final double z;

  @override
  Widget build(BuildContext context) => SoftCard(
        color: C.amberBg,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Semantics(header: true, child: Words(title, style: ts(16, weight: w700, color: C.amber, z: z))),
          const SizedBox(height: 4),
          Dots(items, color: C.amber, z: z),
          const SizedBox(height: 10),
          CompareRows(pairs, other: other, z: z),
        ]),
      );
}

class CompareRows extends StatelessWidget {
  const CompareRows(this.pairs, {super.key, this.other = false, this.z = 1});
  final List<(Support, Support)> pairs;
  final bool other;
  final double z;

  @override
  Widget build(BuildContext context) => RowBox([
        for (final (a, b) in pairs)
          LineRow(pairs.length == 1 ? '둘을 나란히 비교하기' : other ? '${josa(b.short, '과', '와')} 비교하기' : '${josa(a.short, '과', '와')} ${b.short} 비교하기',
              z: z, onTap: () => openCompare(context, a, b)),
      ]);
}
