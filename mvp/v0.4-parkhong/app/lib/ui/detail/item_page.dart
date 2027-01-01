import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/progress.dart';
import '../../domain/review.dart';
import '../../domain/support.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../links.dart';
import '../otter.dart';
import '../theme.dart';
import 'compare_page.dart';
import 'phones.dart';
import 'plan_item_page.dart';
import 'rows.dart';

/// 지원 한 건: 받는 것, 확인할 것, 맞는 조건, 공고 문장, 전화와 공식 안내.
class ItemPage extends StatelessWidget {
  const ItemPage(this.id, {super.key, this.fromNews = false});
  final String id;

  /// 새 소식에서 열었는지. 이때는 담지 않은 지원이어도 무엇이 바뀌었는지 보여줍니다.
  final bool fromNews;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, x = r.findOrNull(id), z = r.large ? 1.1 : 1.0;
    if (x == null) {
      return DetailFrame(
        color: C.plain,
        z: z,
        title: '지금은 볼 수 없는 지원이에요',
        children: [Words('조건이나 날짜, 지원 내용이 바뀌어서 내 목록에서 빠졌어요. 뒤로 가서 다른 지원을 살펴보세요.', style: ts(16, z: z))],
      );
    }
    final info = infoOf(x.field);
    final event = x.field == 'culture', end = x.endsOn;
    final changes = state.changesOf(x);
    final others = [for (final o in r.supports) if (inConflict(x, o)) o];
    final endDay = end == null || !x.endsSoon(r.today) ? '' : '${end.month}월 ${end.day}일';
    final endText = endDay.isEmpty || x.when.contains(endDay)
        ? ''
        : x.hours.isEmpty
            ? '. $endDay까지'
            : '. ${end == r.today ? '오늘이' : '$endDay이'} 올해 마지막';

    // 큰 버튼은 하나만: 담기 전에는 담기, 담은 뒤에는 공식 안내
    final p = state.progressOf(x);
    void official() => openLink(context, x.url);
    void put(Stage stage, String done) {
      state.move(x, stage);
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(duration: const Duration(seconds: 6), persist: false, content: Words(done), action: SnackBarAction(label: '되돌리기', onPressed: () => state.remove(x))));
    }

    final (String text, VoidCallback onTap) = event
        ? ('행사 안내 보기', official)
        : p == null && x.open
            ? ('내 계획에 담기', () => put(Stage.picked, '내 계획에 담았어요.'))
            : p == null && x.opens.isNotEmpty
                ? ('다음에 열릴 때 알려주기', () => put(Stage.later, '다음에 열릴 때쯤 알려드릴게요.'))
                : (x.source.isEmpty ? '공식 안내 보기' : '${x.source} 보기', official);

    Widget fact(String name, String value, {Color? color, String big = '', String open = ''}) {
      final card = SoftCard(
          color: color ?? C.card,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Words(name, style: ts(14, color: color == null ? C.sub : C.ink, z: z)),
            const SizedBox(height: 2),
            if (big.isNotEmpty) Words(big, style: ts(24, weight: w700, height: 1.35, spacing: -.5, z: z)),
            Words(value, style: ts(big.isEmpty ? 16.5 : 15, weight: color == null || big.isNotEmpty ? FontWeight.w400 : w600, z: z)),
            if (open.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Row(children: [Flexible(child: Words(open, style: ts(15, weight: w700, z: z))), const SizedBox(width: 3), const LineIcon('next', size: 16, color: C.ink)])),
          ]),
        );
      return open.isEmpty ? card : Tappable(onTap: official, radius: 20, child: card);
    }
    // 받는 것과 신청이 둘 다 짧으면 나란히, 길면 위아래로 둡니다.
    final when = plainDates('${x.when}$endText'), big = x.amount == x.get ? '' : x.amount;
    // 제목 카드와 다른 색 두 가지.
    final [one, two, ...] = [for (final c in const [C.coral, C.mint, C.apricot]) if (c != info.card) c];
    final facts = [fact(event ? '장소와 요금' : '받는 것', x.get, color: one, big: big), fact(event ? '기간' : '신청', when, color: two, open: event ? '' : '신청 안내 열기')];
    final beside = x.get.length <= 34 && when.length <= 34 && MediaQuery.sizeOf(context).width >= 350 && MediaQuery.textScalerOf(context).scale(16) <= 18;

    const gap = SizedBox(height: 10);
    return DetailFrame(
      color: info.card,
      otter: Otter.paper,
      z: z,
      bottom: BigButton(text, onTap: onTap),
      title: x.name,
      subtitle: [
        if (x.who.isNotEmpty) '${[if (r.answers.parentAge != null) '${r.answers.parentAge}세', kinObject(x.who)].join(' ')} 위한 지원이에요.',
        x.loan.sentence,
      ].where((t) => t.isNotEmpty).join('\n'),
      chip: x.verdict == Verdict.none
          ? null
          : Pill(!x.open ? x.closedText : x.hard.isNotEmpty ? '어려워 보여요' : x.verdict.long, color: x.open && x.verdict == Verdict.check && x.hard.isEmpty ? C.top : C.card, z: z),
      children: [
        if (x.hard.isNotEmpty) ...[NoticeBox('답한 내용으로는 어려워 보여요', [x.hard], z: z), gap],
        if (beside)
          IntrinsicHeight(child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Expanded(flex: 11, child: facts[0]), const SizedBox(width: 10), Expanded(flex: 9, child: facts[1])]))
        else ...[facts[0], gap, facts[1]],
        gap,
        // 담아 두었거나 새 소식에서 열었을 때만 알립니다. 처음 보는 사람에게는 무엇이 바뀌었는지가 필요하지 않고, 고친 날은 맨 아래에 적혀 있습니다.
        if ((p != null || fromNews) && changes.isNotEmpty) ...[fact('최근에 바뀐 내용', changes.join(', ')), gap],
        if (others.isNotEmpty) ...[ClashBox(title: '같이 못 받아요', items: [for (final o in others) '${o.name}${o.open ? '' : ' (지금은 접수가 끝났어요)'}'], pairs: [for (final o in others) (x, o)], other: true, z: z), gap],
        if (!event && !x.open && x.opens.isNotEmpty) ...[fact('지난 신청', openedText(x.opens.last)), gap],
        if (p != null) ...[
          RowBox([LineRow(p.stage == Stage.picked ? '내 계획에 담았어요' : p.stage.text, value: '내 계획에서 보기', z: z, onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => PlanItemPage(x.id))))]),
          gap,
        ],
        if (x.ask.isNotEmpty) Section('이것만 확인하면 돼요', z: z, children: [MarkList(x.ask, done: false, z: z)]),
        if (x.yes.isNotEmpty) Section('맞는 조건', z: z, children: [MarkList(x.yes, done: true, z: z)]),
        if (x.quote.isNotEmpty && !x.quoteRepeats)
          Section('공고에 적힌 문장', z: z, children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: BoxDecoration(color: C.quote, borderRadius: BorderRadius.circular(14)),
              child: Words(x.quote, style: ts(15, z: z)),
            ),
          ]),
        PhoneRows(x, z: z),
        Words(
          [
            if (x.source.isNotEmpty) '${x.source}로만 확인했어요.',
            x.note.isNotEmpty ? x.note : state.checkedText(x),
            event ? '일정은 바뀔 수 있어요.' : '최종 자격은 담당 기관이 정합니다.',
          ].join(' '),
          style: ts(14, color: C.sub, z: z),
        ),
      ],
    );
  }
}
