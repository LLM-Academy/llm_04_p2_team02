import 'package:material_ui/material_ui.dart';

import '../../domain/progress.dart';
import '../../domain/support.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../links.dart';
import '../theme.dart';
import 'ask_day.dart';
import 'item_page.dart';
import 'phones.dart';
import 'rows.dart';

/// 지금 단계와 지킬 날. 예: 신청 중 · 마감 12월 31일 · D-1
String planLine(Support x, Progress p, DateTime today) {
  if (p.stage == Stage.later) {
    final next = nextOpening(x, today);
    return next == null ? '언제 열리는지 자료가 없어요' : '${next.last.year}년에는 ${next.last.month}월 ${next.last.day}일에 열렸어요';
  }
  final due = dueOf(x, p), name = switch (p.stage) { Stage.waiting => '결과 발표', Stage.selected => '서류 기한', _ => '마감' };
  return [p.stage.text, if (due != null) '$name ${due.month}월 ${due.day}일', dDay(due, today)].where((t) => t.isNotEmpty).join(' · ');
}

/// 내 계획의 지원 하나. 큰 버튼은 다음 할 일 하나이고, 다른 상황은 "어디까지 했나요?"에서 고릅니다.
class PlanItemPage extends StatelessWidget {
  const PlanItemPage(this.id, {super.key});
  final String id;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, x = r.findOrNull(id), p = x == null ? null : state.progressOf(x), z = r.large ? 1.1 : 1.0;
    if (x == null) return _gone(context, state, z);
    if (p == null) {
      return DetailFrame(color: C.top, z: z, title: x.name, children: [Words('내 계획에서 뺐어요. 다시 담으려면 지원을 찾아 "내 계획에 담기"를 눌러 주세요.', style: ts(16, z: z))]);
    }
    final kind = state.questionFor(x), today = r.today, changes = state.changesOf(x, after: p);
    final next = _next(context, state, x, p, kind);
    final dated = p.stage == Stage.waiting || p.stage == Stage.selected, dateName = p.stage == Stage.waiting ? '결과가 나오는 날' : '서류 기한';

    return DetailFrame(
      color: C.top,
      z: z,
      title: x.name,
      subtitle: planLine(x, p, today),
      bottom: next == null ? null : BigButton(next.$1, onTap: next.$2),
      children: [
        if (p.stage != Stage.later) Padding(padding: const EdgeInsets.only(bottom: 12), child: SoftCard(child: StageBar(p.stage, z: z))),
        if (kind != null) _note(questionText(kind, x, p, today), C.amberBg, C.amber, z),
        if (x.hard.isNotEmpty) _note('답한 내용으로는 어려워 보여요. ${x.hard}', C.plain, C.grayInk, z),
        if (changes.isNotEmpty) _note('담은 뒤에 바뀌었어요: ${changes.join(', ')}. 다시 확인해 주세요.', C.blueBg, C.blue, z),
        if (p.stage == Stage.selected && kind == null) _note('약정이나 서류를 낼 기한이 있는지 꼭 확인하세요. 놓치면 포기한 것으로 볼 수 있어요.', C.amberBg, C.amber, z),
        if (p.stage == Stage.picked && x.ask.isNotEmpty) ...[
          Section('신청하기 전에 확인하세요', z: z, children: [
            MarkList(x.ask, done: false, z: z),
            const Divider(height: 17, color: C.line),
            CheckLine('확인했어요', value: p.asked, bold: !p.asked, z: z, onChanged: (on) => state.setAsked(x, on)),
          ]),
          if (!p.asked) PhoneRows(x, z: z),
        ],
        RowBox([
          if (dated)
            LineRow(dateName, value: p.on == null ? '날짜 넣기' : '${p.on!.month}월 ${p.on!.day}일', z: z, onTap: () async {
              final (ok, day) = await askDay(context, name: dateName, now: p.on);
              if (ok) state.setDate(x, day);
            }),
          LineRow('지원 내용과 공식 안내', z: z, onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id)))),
        ]),
        if (dated && p.on == null) Padding(padding: const EdgeInsets.fromLTRB(4, 8, 4, 0), child: Words(_dateHint(x, p, today), style: ts(14.5, color: C.sub, z: z))),
        const SizedBox(height: 22),
        Section('어디까지 했나요?', boxed: true, z: z, children: [
          Padding(padding: const EdgeInsets.only(left: 4), child: Words(kind == null ? '변경 사항이 있으면 골라 주세요.' : '그대로면 지금 단계를 다시 눌러 주세요. 다음에 또 물어볼게요.', style: ts(14.5, color: C.sub, z: z))),
          const SizedBox(height: 8),
          RowBox([for (final (stage, text) in _choices(x, p)) _Choice(text, on: stage == p.stage, z: z, onTap: () => _choose(context, state, x, p, kind, stage))]),
        ]),
        Words('준비할 서류와 최종 자격은 공식 안내와 담당 기관에서 확인하세요.', style: ts(14, color: C.sub, z: z)),
      ],
    );
  }

  /// 날짜를 넣으면 무엇이 좋은지와, 넣지 않으면 언제 물어보는지. 부모급여처럼 발표하는 날이 따로 없는 지원도 있어 꼭 넣게 하지 않습니다.
  static String _dateHint(Support x, Progress p, DateTime today) {
    final next = checksOf(x, p).where((c) => c.on.isAfter(today)).firstOrNull?.on;
    final ask = next == null ? '' : '${next.month}월 ${next.day}일';
    return p.stage == Stage.waiting
        ? '결과는 신청한 곳에서 알려줘요. ${ask.isEmpty ? '' : '$ask에 결과가 나왔는지 물어볼게요. '}나오는 날을 알면 넣어 주세요.'
        : '기한을 알면 넣어 주세요. 그 전에 알려드려요.${ask.isEmpty ? '' : ' 모르면 $ask에 물어볼게요.'}';
  }

  /// 조건이나 날짜, 자료가 바뀌어 목록에서 빠진 지원.
  Widget _gone(BuildContext context, AppState state, double z) {
    final h = state.hidden.where((h) => h.id == id).firstOrNull;
    if (h == null) return DetailFrame(color: C.top, z: z, title: '내 계획에 없는 지원이에요', children: const []);
    final on = h.progress.on;
    return DetailFrame(
      color: C.top,
      z: z,
      title: h.name,
      subtitle: [h.progress.stage.text, if (on != null) '${h.progress.stage == Stage.selected ? '서류 기한' : '결과 발표'} ${on.month}월 ${on.day}일'].join(' · '),
      bottom: BigButton('내 계획에서 빼기', onTap: () {
        state.removeId(id);
        _offerUndo(context, state, id, h.name, h.progress, '내 계획에서 뺐어요.');
        Navigator.pop(context);
      }),
      children: [Words('조건이나 날짜, 지원 내용이 바뀌어서 목록에서 빠졌어요. 이 지원은 알림이 가지 않으니, 신청한 것은 담당 기관에 확인하세요. 조건을 되돌리면 다시 나올 수 있어요.', style: ts(16, z: z))],
    );
  }

  static Widget _note(String text, Color back, Color color, double z) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        decoration: BoxDecoration(color: back, borderRadius: BorderRadius.circular(20)),
        child: Words(text, style: ts(16, weight: w600, color: color, z: z)),
      );

  /// 다음 할 일 하나.
  (String, VoidCallback)? _next(BuildContext context, AppState state, Support x, Progress p, CheckKind? kind) => switch (p.stage) {
        Stage.picked when kind != CheckKind.missed => ('신청 시작하기', () {
            _move(context, x, Stage.applying);
            openLink(context, x.url);
          }),
        Stage.picked || Stage.applying => ('신청했어요', () => _move(context, x, Stage.waiting)),
        Stage.waiting => ('결과가 나왔어요', () => _result(context, x)),
        Stage.selected => ('혜택을 받았어요', () => _move(context, x, Stage.done)),
        Stage.later => ('공고 보기', () => openLink(context, x.url)),
        Stage.done => null,
      };

  /// 고를 수 있는 단계. null은 그만두기.
  static List<(Stage?, String)> _choices(Support x, Progress p) => [
        (Stage.picked, '아직 시작하지 않았어요'),
        (Stage.applying, '신청하는 중이에요'),
        (Stage.waiting, '신청하고 결과를 기다려요'),
        (Stage.selected, '선정됐어요'),
        if (!x.aside) (Stage.done, '혜택을 받았어요'),
        (Stage.later, p.stage == Stage.waiting ? '안 됐어요' : '이번에는 못 했어요'),
        (null, '그만하고 싶어요'),
      ];

  void _choose(BuildContext context, AppState state, Support x, Progress p, CheckKind? kind, Stage? to) {
    if (to == p.stage) {
      if (kind == null) return;
      state.notYet(x);
      ScaffoldMessenger.of(context)
        ..clearSnackBars()
        ..showSnackBar(SnackBar(content: Words('알겠어요. 다음에 또 물어볼게요.')));
      return;
    }
    switch (to) {
      case null:
        state.remove(x);
        _offerUndo(context, state, x.id, x.name, p, '내 계획에서 뺐어요.');
        Navigator.pop(context);
      case final stage:
        _move(context, x, stage);
    }
  }
}

// ── 단계를 옮기는 동작 ──

/// 단계를 옮기고, 잘못 눌렀을 때 되돌릴 수 있게 잠시 물어봅니다.
void _move(BuildContext context, Support x, Stage stage) {
  final state = AppScope.read(context), before = state.progressOf(x);
  state.move(x, stage);
  _offerUndo(context, state, x.id, x.name, before, switch (stage) {
    Stage.picked => '아직 시작하지 않은 것으로 바꿨어요.',
    Stage.applying => '신청 중으로 바꿨어요.',
    Stage.waiting => '결과를 기다리는 것으로 바꿨어요.',
    Stage.selected => '선정된 것으로 바꿨어요.',
    Stage.done => '받은 지원으로 옮겼어요.',
    Stage.later => '다음에 알려드릴 지원으로 옮겼어요.',
  });
}

void _offerUndo(BuildContext context, AppState state, String id, String name, Progress? before, String text) => ScaffoldMessenger.of(context)
  ..clearSnackBars()
  ..showSnackBar(SnackBar(
    duration: const Duration(seconds: 6),
    persist: false, // 버튼이 있는 알림은 적어 두지 않으면 저절로 닫히지 않음
    content: Words(text),
    action: before == null ? null : SnackBarAction(label: '되돌리기', onPressed: () => state.restoreId(id, name, before)),
  ));

/// 선정됐는지 고릅니다.
Future<void> _result(BuildContext context, Support x) async {
  final good = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      title: Words('어떻게 됐나요?', style: ts(20, weight: w700, height: 1.35)),
      contentPadding: const EdgeInsets.fromLTRB(20, 14, 20, 22),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        RowBox([
          for (final (value, text) in const [(true, '선정됐어요'), (false, '안 됐어요')])
            Tappable(
              onTap: () => Navigator.pop(context, value),
              child: Container(width: double.infinity, constraints: const BoxConstraints(minHeight: 56), padding: const EdgeInsets.symmetric(horizontal: 16), alignment: Alignment.centerLeft, child: Words(text, style: ts(17, weight: w600))),
            ),
        ]),
      ]),
    ),
  );
  if (good == null || !context.mounted) return;
  _move(context, x, good ? Stage.selected : Stage.later);
}

/// 신청 전 → 신청 중 → 결과 → 받음
class StageBar extends StatelessWidget {
  const StageBar(this.stage, {super.key, required this.z});
  final Stage stage;
  final double z;

  @override
  Widget build(BuildContext context) {
    const names = ['신청 전', '신청 중', '결과', '받음'];
    final at = switch (stage) { Stage.picked => 0, Stage.applying => 1, Stage.waiting || Stage.selected => 2, _ => 3 };
    return Semantics(
      label: '지금 단계: ${stage.text}',
      excludeSemantics: true,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        for (final (i, name) in names.indexed) ...[
          if (i > 0) const SizedBox(width: 4),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(height: 6, decoration: BoxDecoration(color: i <= at ? C.strong : C.line, borderRadius: BorderRadius.circular(3))),
              const SizedBox(height: 4),
              FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: Words(i == at && stage == Stage.selected ? '선정됨' : name, style: ts(14, height: 1.3, weight: i == at ? w700 : FontWeight.w400, color: i == at ? C.ink : C.sub, z: z))),
            ]),
          ),
        ],
      ]),
    );
  }
}

class _Choice extends StatelessWidget {
  const _Choice(this.text, {required this.on, required this.z, required this.onTap});
  final String text;
  final bool on;
  final double z;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        inMutuallyExclusiveGroup: true,
        checked: on,
        child: Tappable(
          onTap: onTap,
          color: on ? C.picked : C.card,
          child: Container(
            constraints: const BoxConstraints(minHeight: 52),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            child: Row(children: [
              Expanded(child: Words(text, style: ts(16, weight: on ? w700 : FontWeight.w400, z: z))),
              const SizedBox(width: 8),
              CheckMark(on: on, round: true),
            ]),
          ),
        ),
      );
}
