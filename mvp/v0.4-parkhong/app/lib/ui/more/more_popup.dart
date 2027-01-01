import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../domain/more.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../detail/item_page.dart';
import '../otter.dart';
import '../screen.dart';
import '../theme.dart';

/// "몇 가지 더" 창을 화면 아래에서 올립니다. [flow]이면 추천 순서 다음에 나온 것이고, 아니면 메인화면에서 다시 연 것입니다.
Future<void> showMore(BuildContext context, {bool flow = false}) {
  AppScope.read(context).moreShown = true;
  final screen = Screen.of(context);
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    // 답하던 것을 실수로 잃지 않게, 바깥을 누르거나 끌어 내려서 닫지 않습니다.
    isDismissible: false,
    enableDrag: false,
    backgroundColor: C.paper,
    clipBehavior: Clip.antiAlias,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    constraints: BoxConstraints(maxWidth: screen.wide || screen.low ? 620 : double.infinity),
    builder: (_) => MorePopup(flow: flow),
  );
}

/// 지원마다 따로 보는 조건을 한 화면에 하나씩 묻고, 마지막에 지원마다 맞음과 어려움을 보여줍니다.
class MorePopup extends StatefulWidget {
  const MorePopup({super.key, this.flow = false});
  final bool flow;

  /// 고른 뒤 다음 질문으로 넘어가기까지.
  static const pause = Duration(milliseconds: 500);

  @override
  State<MorePopup> createState() => _MorePopupState();
}

class _MorePopupState extends State<MorePopup> {
  /// -1 처음, 0부터 질문, 질문 수와 같으면 결과.
  late int _at;
  late final List<MoreQuestion> _questions;

  /// 끝까지 답해야 반영합니다. 도중에 그만두면 버립니다.
  final MoreAnswers _draft = {};
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    final state = AppScope.read(context);
    _questions = state.moreQuestions;
    _draft.addAll({for (final MapEntry(:key, :value) in state.more.entries) key: {...value}});
    final done = _questions.every((q) => _draft.containsKey(q.key));
    _at = !widget.flow && done ? _questions.length : -1;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _go(int at) {
    _timer?.cancel();
    if (at == _questions.length) AppScope.read(context).answerMore({for (final q in _questions) q.key: {...?_draft[q.key]}});
    setState(() => _at = at);
  }

  void _pick(MoreQuestion q, String value) {
    if (q.many) return setState(() => _toggle(_draft[q.key] ??= {}, value));
    setState(() => _draft[q.key] = {value});
    _timer?.cancel();
    final next = _at + 1;
    _timer = Timer(MorePopup.pause, () {
      if (mounted) _go(next);
    });
  }

  /// 여러 개를 고르는 질문. "없어요"와 "모르겠어요"는 다른 것과 함께 고를 수 없습니다.
  static void _toggle(Set<String> picked, String value) {
    if (picked.remove(value)) return;
    if (value == moreNone || value == moreUnknown) {
      picked.clear();
    } else {
      picked.removeAll(const [moreNone, moreUnknown]);
    }
    picked.add(value);
  }

  void _close() => Navigator.pop(context);

  @override
  Widget build(BuildContext context) {
    final screen = Screen.of(context), side = screen.size.width < 340 ? 16.0 : 22.0;
    final (:top, :body, :bottom) = _at < 0 ? _intro() : _at < _questions.length ? _question(_questions[_at]) : _results(AppScope.of(context).moreResults);
    return PopScope(
      canPop: _at < 0 || _at == _questions.length,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) _go(_at - 1); // 뒤로 가면 앞 질문
      },
      child: ConstrainedBox(
        // 뒤의 메인화면이 조금 보이게 둡니다.
        constraints: BoxConstraints(maxHeight: screen.size.height * (screen.low ? .96 : .88)),
        child: SafeArea(
          top: false,
          child: MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(MediaQuery.textScalerOf(context).scale(16) / 16 * screen.zoom)),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              if (top != null) Padding(padding: EdgeInsets.fromLTRB(side, 18, side, 0), child: top),
              Flexible(
                child: SingleChildScrollView(
                  key: ValueKey(_at), // 다음 질문은 맨 위부터
                  padding: EdgeInsets.fromLTRB(side, top == null ? 24 : 14, side, 8),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: body),
                ),
              ),
              Padding(padding: EdgeInsets.fromLTRB(side, 8, side, 12), child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: bottom)),
            ]),
          ),
        ),
      ),
    );
  }

  static Widget _title(String text) => Semantics(header: true, liveRegion: true, child: Words(text, style: ts(22, weight: w700, height: 1.38, spacing: -.3, color: C.ink)));

  ({Widget? top, List<Widget> body, List<Widget> bottom}) _intro() => (
        top: null,
        body: [
          if (!Screen.of(context).low) ...[
            Center(child: OtterImage(Otter.look, height: MediaQuery.sizeOf(context).height < 640 ? 104 : 140)),
            const SizedBox(height: 10),
          ],
          _title('${_questions.length}개만 답하면 혜택을\n더 잘 찾아드려요'),
          const SizedBox(height: 8),
          Words('답은 저장하거나 보내지 않아요.', style: ts(16, color: C.sub)),
          const SizedBox(height: 8),
        ],
        bottom: [BigButton('이어서 답하기', onTap: () => _go(0)), LinkButton('나중에 할게요', onTap: _close)],
      );

  ({Widget? top, List<Widget> body, List<Widget> bottom}) _question(MoreQuestion q) {
    final picked = _draft[q.key] ?? const <String>{};
    return (
      top: Row(children: [
        Expanded(
          child: ClipRRect(borderRadius: BorderRadius.circular(3), child: LinearProgressIndicator(minHeight: 5, value: (_at + 1) / _questions.length, color: C.strong, backgroundColor: C.line)),
        ),
        const SizedBox(width: 12),
        Words('${_at + 1} / ${_questions.length}', style: ts(14.5, weight: w600, color: C.sub)),
      ]),
      body: [
        _title(q.title),
        if (q.hint.isNotEmpty) ...[const SizedBox(height: 4), Words(q.hint, style: ts(15.5, color: C.sub))],
        const SizedBox(height: 14),
        for (final (value, label) in q.options) Padding(padding: const EdgeInsets.only(bottom: 8), child: _Option(label, on: picked.contains(value), many: q.many, onTap: () => _pick(q, value))),
      ],
      bottom: [
        if (q.many)
          BigButton(picked.isEmpty ? '건너뛰기' : '다음', onTap: () {
            if (picked.isEmpty) _draft[q.key] = {moreUnknown};
            _go(_at + 1);
          }),
        Row(children: [
          Expanded(child: Align(alignment: Alignment.centerLeft, child: _Small('이전', C.ink, () => _go(_at - 1)))),
          _Small('그만하기', C.sub, _close),
        ]),
      ],
    );
  }

  ({Widget? top, List<Widget> body, List<Widget> bottom}) _results(List<MoreOutcome> results) => (
        top: null,
        body: [
          _title('답한 내용으로 본 결과'),
          const SizedBox(height: 6),
          Words('최종 자격은 담당 기관이 정해요.', style: ts(15.5, weight: w600, color: C.ink)),
          const SizedBox(height: 12),
          // 지금 신청할 수 있는 것을 먼저. 끝난 것은 다음을 준비하도록 아래에 따로 모읍니다.
          for (final (title, list) in [('', [for (final r in results) if (r.item.open || r.item.unclear) r]), ('지금은 접수가 끝난 지원', [for (final r in results) if (!r.item.open && !r.item.unclear) r])])
            if (list.isNotEmpty) ...[
              if (title.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 16, bottom: 2), child: Semantics(header: true, child: Words(title, style: ts(15.5, weight: w700, color: C.sub)))),
              for (final (i, r) in list.indexed) ...[
                if (i > 0) const Divider(height: 1, color: C.line),
                _ResultRow(r),
              ],
            ],
          const SizedBox(height: 10),
          Words('공고의 조건을 모두 물어본 것은 아니에요. 답은 저장하거나 보내지 않아요.', style: ts(14.5, color: C.sub)),
        ],
        bottom: [BigButton(widget.flow ? '추천 혜택 보기' : '메인화면 보기', onTap: _close), LinkButton('다시 답하기', onTap: () => _go(0))],
      );
}

class _Small extends StatelessWidget {
  const _Small(this.text, this.color, this.onTap);
  final String text;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tappable(
        onTap: onTap,
        radius: 8,
        child: Container(
          constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
          padding: const EdgeInsets.symmetric(horizontal: 8),
          child: Center(widthFactor: 1, heightFactor: 1, child: Words(text, style: ts(16, weight: w600, color: color))),
        ),
      );
}

class _Option extends StatelessWidget {
  const _Option(this.text, {required this.on, required this.many, required this.onTap});
  final String text;
  final bool on, many;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        inMutuallyExclusiveGroup: !many,
        checked: on,
        child: Tappable(
          onTap: onTap,
          color: on ? C.picked : C.card,
          radius: 18,
          border: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1),
          child: Container(
            constraints: const BoxConstraints(minHeight: 52),
            padding: const EdgeInsets.fromLTRB(16, 9, 12, 9),
            child: Row(children: [
              Expanded(child: Words(text, style: ts(16.5, height: 1.35, weight: on ? w700 : FontWeight.w400, color: C.ink))),
              const SizedBox(width: 8),
              CheckMark(on: on, round: !many),
            ]),
          ),
        ),
      );
}

class _ResultRow extends StatelessWidget {
  const _ResultRow(this.result);
  final MoreOutcome result;

  @override
  Widget build(BuildContext context) {
    final (:item, :kind, :reason) = result;
    final (color, back) = switch (kind) { MoreKind.ok => (C.blue, C.blueBg), MoreKind.check => (C.amber, C.amberBg), MoreKind.hard => (C.grayInk, C.gray) };
    return Tappable(
      onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(item.id))),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 11),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words(item.name, style: ts(16.5, weight: w700, height: 1.35, color: C.ink)),
              const SizedBox(height: 2),
              Words(reason, style: ts(15, height: 1.4, color: C.ink)),
              if (!item.open) Words(item.unclear ? '접수 중인지 확인해 보세요.' : '${item.closedText}.', style: ts(14.5, height: 1.4, color: C.sub)),
            ]),
          ),
          const SizedBox(width: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
            decoration: BoxDecoration(color: back, borderRadius: BorderRadius.circular(20)),
            child: Words(kind.label, style: ts(14.5, weight: w700, color: color)),
          ),
        ]),
      ),
    );
  }
}

/// 메인화면 위쪽에서 팝업을 다시 여는 버튼.
class MoreBar extends StatelessWidget {
  const MoreBar({super.key, required this.z});
  final double z;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), questions = state.moreQuestions;
    if (questions.isEmpty) return const SizedBox();
    final results = state.moreResults, left = questions.where((q) => !state.more.containsKey(q.key)).length;
    int count(MoreKind k) => results.where((r) => r.kind == k).length;
    final text = results.isEmpty || left > 0 ? '${results.isEmpty ? questions.length : left}개만 답하면 더 잘 찾아드려요' : [for (final k in MoreKind.values) if (count(k) > 0) '${k.label} ${count(k)}'].join(' · ');
    return Padding(
      padding: const EdgeInsets.only(top: 2),
      child: Tappable(
        onTap: () => showMore(context),
        color: C.card,
        radius: 24,
        child: Container(
          constraints: const BoxConstraints(minHeight: 48),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          child: Row(children: [
            LineIcon('clip', size: 20 * z),
            const SizedBox(width: 8),
            Expanded(child: Words(text, style: ts(15, weight: w600, height: 1.3, z: z))),
            const SizedBox(width: 8),
            Words(results.isEmpty || left > 0 ? '답하기' : '결과 보기', style: ts(14.5, weight: w700, height: 1.3, z: z)),
          ]),
        ),
      ),
    );
  }
}
