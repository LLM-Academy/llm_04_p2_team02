import 'package:material_ui/material_ui.dart';

import '../../domain/progress.dart';
import '../../domain/review.dart';
import '../../domain/support.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../detail/compare_page.dart';
import '../detail/item_page.dart';
import '../detail/rows.dart';
import '../theme.dart';
import 'review_page.dart';
import 'step_frame.dart';

/// 분야마다 먼저 보이는 수.
const _keep = 3;

/// 마음에 드는 지원 담기. 누르면 바로 담기고, 다 고르면 내 화면이 만들어집니다.
class PickPage extends StatefulWidget {
  const PickPage({super.key, this.fixing = false});

  /// 메인화면을 본 뒤 담은 것을 바꾸는 중인지.
  final bool fixing;

  @override
  State<PickPage> createState() => _PickPageState();
}

class _PickPageState extends State<PickPage> {
  final _more = <String>{};

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, picked = [for (final (x, _) in state.active) x];
    final first = [for (final p in state.review!.first) p.item], firstIds = {for (final x in first) x.id};
    final clash = conflictsIn(picked);
    final loans = [for (final x in r.supports) if (x.open && x.aside) x];
    return StepFrame(
      back: widget.fixing ? '뒤로' : '이전',
      title: '마음에 드는\n지원을 담아 주세요',
      subtitle: '담은 지원으로 내 계획을 만들어요.${widget.fixing ? '' : ' 안 담고 넘어가도 돼요.'}',
      bottom: [
        if (clash.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: Tappable(
              onTap: () => openCompare(context, clash.first.$1, clash.first.$2),
              child: Semantics(
                liveRegion: true,
                child: Words(conflictText(clash.first.$1, clash.first.$2), tail: '비교하기', tailStyle: ts(15, weight: w700, color: C.ink), textAlign: TextAlign.center, style: ts(15, weight: w600, color: C.amber)),
              ),
            ),
          ),
        BigButton(
          widget.fixing
              ? '다 골랐어요 (${picked.length}건)'
              : picked.isEmpty
                  ? '메인화면 보기'
                  : '${picked.length}건으로 내 화면 만들기',
          onTap: () => widget.fixing ? Navigator.pop(context) : openMain(context),
        ),
      ],
      children: [
        if (first.isNotEmpty) ...[const StepTitle('먼저 볼 지원'), ..._rows(state, first)],
        for (final f in r.rank)
          if (f.field != 'culture')
            if ([for (final x in r.inField(f.field)) if (!firstIds.contains(x.id)) x] case final list when list.isNotEmpty) ..._field(state, f.field, list),
        if (loans.isNotEmpty) ...[StepTitle(loanTitle(loans)), ..._rows(state, loans)],
      ],
    );
  }

  void _toggle(AppState state, Support x) {
    if (!state.isPicked(x) || state.canDrop(x)) return state.pick(x, !state.isPicked(x));
    ScaffoldMessenger.of(context)
      ..clearSnackBars()
      ..showSnackBar(SnackBar(content: Words('신청을 시작한 지원은 내 계획에서 그만둘 수 있어요.')));
  }

  List<Widget> _field(AppState state, String field, List<Support> list) {
    final info = infoOf(field), cut = !_more.contains(field) && list.length > _keep + 1;
    return [
      Padding(
        padding: const EdgeInsets.only(top: 24, bottom: 10),
        child: Row(children: [
          IconTile(info.icon, color: info.card, size: 32),
          const SizedBox(width: 9),
          Expanded(child: Semantics(header: true, child: Words(info.name, tail: '${list.length}건', tailStyle: ts(14, color: C.sub), style: ts(17, weight: w700, color: C.ink)))),
        ]),
      ),
      ..._rows(state, cut ? list.take(_keep) : list),
      if (cut) LinkButton('${info.name} ${list.length - _keep}건 더 보기', onTap: () => setState(() => _more.add(field))),
    ];
  }

  Iterable<Widget> _rows(AppState state, Iterable<Support> items) => items.map((x) => Padding(padding: const EdgeInsets.only(bottom: 8), child: _PickRow(x, on: state.isPicked(x), onTap: () => _toggle(state, x))));
}

class _PickRow extends StatelessWidget {
  const _PickRow(this.item, {required this.on, required this.onTap});
  final Support item;
  final bool on;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final x = item, color = x.aside || x.verdict == Verdict.check ? C.amber : C.blue;
    final p = AppScope.of(context).progressOf(x), stage = p != null && p.stage != Stage.picked ? p.stage.text : null;
    return Material(
      key: ValueKey('pick-${x.id}'),
      color: on ? C.picked : C.card,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1)),
      child: IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(
            child: Semantics(
              checked: on,
              child: InkWell(
                onTap: onTap,
                child: Container(
                  constraints: const BoxConstraints(minHeight: 64),
                  padding: const EdgeInsets.fromLTRB(14, 10, 4, 10),
                  child: Row(children: [
                    CheckMark(on: on),
                    const SizedBox(width: 10),
                    IconTile(x.icon, color: infoOf(x.field).card, size: 38),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
                        Words(x.name, tail: x.who, tailStyle: ts(14, weight: w600, color: infoOf(x.field).deep), style: ts(16, weight: w600, height: 1.35, color: C.ink)),
                        Words(x.amount.isNotEmpty ? x.amount : x.get, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(14, height: 1.4, color: C.sub)),
                        Words(stage ?? (x.aside ? x.loan.long : x.verdict.long), style: ts(14, weight: w600, color: color)),
                      ]),
                    ),
                  ]),
                ),
              ),
            ),
          ),
          Tappable(
            onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id))),
            label: '${x.name} 자세히 보기',
            child: Container(
              constraints: const BoxConstraints(minWidth: 52),
              padding: const EdgeInsets.fromLTRB(4, 0, 12, 0),
              alignment: Alignment.center,
              child: Words('자세히', style: ts(14, weight: w600, color: C.sub)),
            ),
          ),
        ]),
      ),
    );
  }
}
