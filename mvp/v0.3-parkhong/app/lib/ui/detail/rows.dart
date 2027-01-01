import 'package:material_ui/material_ui.dart';

import '../../domain/support.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../otter.dart';
import '../screen.dart';
import '../setup/setup_page.dart';
import '../theme.dart';
import 'item_page.dart';

/// 지원금이 아닌 돈의 제목.
String loanTitle(List<Support> loans) => loans.any((x) => x.loan == Loan.collateral) ? '대출과 주택연금' : '갚아야 하는 돈 (대출)';

/// 안쪽 화면의 틀: 뒤로 가기, 제목이 든 파스텔 카드, 그 아래의 카드들.
class DetailFrame extends StatelessWidget {
  const DetailFrame({super.key, required this.color, required this.title, required this.children, this.subtitle = '', this.chip, this.otter, this.bottom, this.z = 1});
  final Color color;
  final String title, subtitle;
  final Widget? chip;

  /// 제목 오른쪽의 수달. 카드의 아랫선에 서 있습니다.
  final Otter? otter;

  /// 화면 아래에 붙는 큰 버튼. 한 화면에 하나만 둡니다.
  final Widget? bottom;
  final List<Widget> children;
  final double z;

  @override
  Widget build(BuildContext context) {
    final screen = Screen.of(context), side = screen.wide ? 28.0 : screen.size.width < 340 ? 12.0 : 16.0, edge = MediaQuery.paddingOf(context);
    final back = Align(alignment: Alignment.centerLeft, child: BackLink('뒤로', z: z));
    final head = SoftCard(
      color: color,
      radius: 22,
      padding: const EdgeInsets.fromLTRB(18, 18, 14, 0),
      child: BesideOtter(otter, height: 84, room: 150, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (chip != null) Align(alignment: Alignment.centerLeft, child: Padding(padding: const EdgeInsets.only(bottom: 10), child: chip)),
        Semantics(header: true, child: Words(title, style: ts(23, weight: w700, height: 1.32, spacing: -.5, z: z))),
        if (subtitle.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Words(subtitle, style: ts(15, z: z))),
        const SizedBox(height: 18),
      ])),
    );
    Widget list({required bool withHead, required double end}) => PageBody(
          child: ListView(padding: EdgeInsets.fromLTRB(side, withHead ? 2 : 12, side + (withHead ? 0 : edge.right), end), children: [
            if (withHead) ...[head, const SizedBox(height: 14)],
            ...children,
          ]),
        );
    // 눕힌 폰에서는 제목과 버튼을 왼쪽에 두어 내용이 보이는 자리를 넓힙니다.
    if (screen.low) {
      return PageFrame(
        body: SafeArea(
          bottom: false,
          right: false,
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(
              width: (screen.size.width * .32).clamp(210, 300),
              child: Column(children: [
                Expanded(child: PageBody(child: SingleChildScrollView(padding: EdgeInsets.fromLTRB(side, 4, 0, 8), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [back, head])))),
                if (bottom != null) PageBody(heightFactor: 1, child: Padding(padding: EdgeInsets.fromLTRB(side, 8, 0, 12 + edge.bottom), child: bottom)),
              ]),
            ),
            Expanded(child: list(withHead: false, end: 28 + edge.bottom)),
          ]),
        ),
      );
    }
    return PageFrame(
      // 여기에 두면 "담았어요" 같은 알림줄이 버튼을 가리지 않고 그 위에 나옵니다.
      bottom: bottom == null ? null : PageBody(heightFactor: 1, child: Padding(padding: EdgeInsets.fromLTRB(side, 8, side, 14 + edge.bottom), child: bottom)),
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          PageBody(heightFactor: 1, child: Padding(padding: EdgeInsets.fromLTRB(side + 6, 4, side, 0), child: back)),
          Expanded(child: list(withHead: true, end: 24 + (bottom == null ? edge.bottom : 0))),
        ]),
      ),
    );
  }
}

/// 제목이 있는 묶음. 흰 카드에 담고, 안에 이미 상자가 있으면([boxed]) 제목만 위에 둡니다.
class Section extends StatelessWidget {
  const Section(this.title, {super.key, required this.children, this.boxed = false, this.z = 1});
  final String title;
  final List<Widget> children;
  final bool boxed;
  final double z;

  @override
  Widget build(BuildContext context) {
    final body = Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(padding: EdgeInsets.only(left: boxed ? 4 : 0), child: Semantics(header: true, child: Words(title, style: ts(16.5, weight: w700, z: z)))),
      SizedBox(height: boxed ? 8 : 6),
      ...children,
    ]);
    return Padding(padding: EdgeInsets.only(bottom: boxed ? 22 : 12), child: boxed ? body : SoftCard(child: body));
  }
}

/// 아이콘이 있는 지원 목록.
class SupportRows extends StatelessWidget {
  const SupportRows(this.items, {super.key, this.showVerdict = true, this.showWho = true, this.endsFrom, this.showWhen = false, this.z = 1});
  final List<Support> items;

  /// 언제 끝나는지도 적을 때 넘기는 오늘 날짜.
  final DateTime? endsFrom;
  final bool showVerdict, showWho;

  /// 신청 시기도 적을지. 끝난 지원에서 지난 시기를 보고 다음을 준비하게 합니다.
  final bool showWhen;
  final double z;

  @override
  Widget build(BuildContext context) => Column(children: divided([for (final x in items) _row(context, x)]));

  Widget _row(BuildContext context, Support x) {
    final info = infoOf(x.field), got = AppScope.of(context).isGot(x);
    final (color, status) = got
        ? (C.blue, '받았어요')
        : !x.open
            ? (C.sub, x.closedText)
            : (x.verdict == Verdict.ok ? C.blue : C.amber, x.verdict.long);
    return Tappable(
      onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id))),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 13),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          IconTile(x.icon, color: info.card, size: 42 * z),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words(x.name, tail: showWho ? x.who : '', tailStyle: ts(14, weight: w600, color: info.deep), style: ts(16, weight: w600, height: 1.4, z: z)),
              if (endsFrom != null && x.endsOn != null) Words(x.endsText(endsFrom!), style: ts(14.5, weight: w700, height: 1.45, z: z)),
              Words(x.field == 'culture' ? x.when : x.amount.isNotEmpty ? x.amount : x.get, style: ts(14.5, color: C.sub, z: z)),
              if (showWhen && x.when.isNotEmpty) Words(x.when, style: ts(14.5, weight: w600, height: 1.45, z: z)),
              if (status.isNotEmpty && (showVerdict || got)) Words(status, style: ts(14, weight: w600, color: color, z: z)),
              if (x.aside) Words(x.loan.long, style: ts(14, weight: w600, color: C.amber, z: z)),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// 이사 단계의 할 일. 눌러서 마친 것을 표시합니다.
class TodoList extends StatelessWidget {
  const TodoList(this.todos, {super.key, this.z = 1});
  final List<String> todos;
  final double z;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return Column(children: divided([
      for (final (i, t) in todos.indexed)
        CheckLine(
          t,
          value: state.isDone(i),
          strike: true,
          z: z,
          onChanged: (on) => state.setDone(i, on),
        ),
    ]));
  }
}

/// 체크하는 한 줄.
class CheckLine extends StatelessWidget {
  const CheckLine(this.text, {super.key, required this.value, required this.onChanged, this.strike = false, this.bold = false, this.color = C.strong, this.z = 1});
  final String text;
  final bool value, strike, bold;
  final ValueChanged<bool> onChanged;
  final Color color;
  final double z;

  @override
  Widget build(BuildContext context) => MergeSemantics(
        child: InkWell(
          onTap: () => onChanged(!value),
          child: Container(
            constraints: const BoxConstraints(minHeight: 50),
            child: Row(children: [
              Checkbox(value: value, activeColor: color, onChanged: (on) => onChanged(on!)),
              const SizedBox(width: 2),
              Expanded(
                child: Words(text,
                    style: ts(16, height: 1.4, weight: bold ? w600 : FontWeight.w400, color: strike && value ? C.sub : C.ink, z: z)
                        .copyWith(decoration: strike && value ? TextDecoration.lineThrough : null)),
              ),
            ]),
          ),
        ),
      );
}

/// 다른 화면으로 가거나 값을 바꾸는 한 줄. 큰 버튼과 헷갈리지 않게 목록처럼 보입니다.
class LineRow extends StatelessWidget {
  const LineRow(this.text, {super.key, required this.onTap, this.value = '', this.icon, this.z = 1});
  final String text, value;
  final String? icon;
  final VoidCallback onTap;
  final double z;

  @override
  Widget build(BuildContext context) => Tappable(
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 54),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: LayoutBuilder(builder: (_, box) => Row(children: [
            if (icon != null) ...[LineIcon(icon!, size: 22, color: C.sub), const SizedBox(width: 10)],
            Expanded(child: Words(text, style: ts(16, weight: w600, height: 1.35, z: z))),
            if (value.isNotEmpty) ...[const SizedBox(width: 10), ConstrainedBox(constraints: BoxConstraints(maxWidth: box.maxWidth * .5), child: Words(value, textAlign: TextAlign.right, style: ts(15, height: 1.35, color: C.sub, z: z)))],
            const SizedBox(width: 4),
            const LineIcon('next', size: 18, color: C.sub),
          ])),
        ),
      );
}

/// 줄들을 담는 흰 상자.
class RowBox extends StatelessWidget {
  const RowBox(this.children, {super.key});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Material(
        color: C.card,
        clipBehavior: Clip.antiAlias,
        borderRadius: BorderRadius.circular(18),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: divided(children)),
      );
}
