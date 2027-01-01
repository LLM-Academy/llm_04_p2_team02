import 'package:material_ui/material_ui.dart';

import '../../domain/review.dart';
import '../../domain/support.dart';
import '../../state/ai_client.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../detail/compare_page.dart';
import '../detail/item_page.dart';
import '../home/main_page.dart';
import '../otter.dart';
import '../theme.dart';
import 'pick_page.dart';
import 'step_frame.dart';

enum _Stage { consent, waiting, done }

/// 추천 점검. AI 서버를 연결했으면 물어볼지 먼저 묻고, 아니면 앱이 고른 결과를 바로 보여줍니다.
class ReviewPage extends StatefulWidget {
  const ReviewPage({super.key, this.again = false});

  /// 메인화면에서 다시 점검하는 중인지.
  final bool again;

  @override
  State<ReviewPage> createState() => _ReviewPageState();
}

class _ReviewPageState extends State<ReviewPage> {
  late _Stage _stage = AppScope.read(context).askAi == null ? _Stage.done : _Stage.consent;
  bool _failed = false;

  Future<void> _askAi() async {
    setState(() => _stage = _Stage.waiting);
    final ok = await AppScope.read(context).reviewWithAi();
    if (!mounted || _stage != _Stage.waiting) return;
    setState(() {
      _failed = !ok;
      _stage = _Stage.done;
    });
  }

  void _show() => setState(() => _stage = _Stage.done);

  void _pick() {
    Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const PickPage()));
  }

  void _skip() {
    AppScope.read(context).setPicked(const []);
    openMain(context);
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), back = widget.again ? '뒤로' : '이전';
    return switch (_stage) {
      _Stage.consent => StepFrame(
          back: back,
          otter: Otter.look,
          title: '먼저 볼 지원을\nAI에게 물어볼까요?',
          subtitle: '찾은 지원 가운데 먼저 볼 3건과 이유를 AI가 골라요. 조건이 맞는지는 AI가 정하지 않아요.',
          bottom: [BigButton('AI에게 물어보기', onTap: _askAi), LinkButton('보내지 않고 그냥 보기', onTap: _show)],
          children: [
            const SizedBox(height: 22),
            _Sent('보내는 것', ['나이대 (${state.result!.answers.age! ~/ 10 * 10}대)', '사는 구 (${state.answers.gu})', '내 조건으로 찾은 지원 목록'], C.ink),
            const SizedBox(height: 10),
            const _Sent('보내지 않는 것', ['정확한 나이와 성별', '부모님과 아이의 나이', '이름과 연락처 (처음부터 묻지 않아요)'], C.sub),
            const SizedBox(height: 14),
            Words('구글의 AI(Gemini)로 보내요. 보낸 내용은 구글이 서비스를 고치는 데 쓸 수 있고, 지원 목록을 보면 부모님을 모시는지, 아이가 있는지 짐작할 수 있어요.', style: ts(14.5, color: C.sub)),
          ],
        ),
      _Stage.waiting => StepFrame(
          back: back,
          otter: Otter.look,
          title: 'AI가 먼저 볼 지원을\n고르고 있어요',
          subtitle: '길면 $aiWaitSeconds초쯤 걸려요.',
          bottom: [LinkButton('기다리지 않고 보기', onTap: _show)],
          children: const [SizedBox(height: 60), Center(child: CircularProgressIndicator(color: C.strong))],
        ),
      _Stage.done => _result(state, state.review!, back),
    };
  }

  Widget _result(AppState state, Review review, String back) {
    if (review.first.isEmpty) {
      return StepFrame(
        back: back,
        otter: Otter.look,
        title: '지금은 맞는\n지원이 없어요',
        subtitle: '상황이 바뀌면 조건을 바꿔 다시 볼 수 있어요.',
        bottom: [BigButton('메인화면 보기', onTap: _skip)],
        children: const [],
      );
    }
    return StepFrame(
      back: back,
      otter: Otter.look,
      title: '추천 혜택을\n모았어요',
      subtitle: review.byAi
          ? 'AI가 먼저 볼 지원과 이유를 골랐어요. 공고를 꼭 확인하세요.'
          : _failed
              ? 'AI가 답하지 못해서 알려주신 내용을 보고 골랐어요.'
              : '알려주신 내용을 보고 골랐어요.',
      bottom: [
        BigButton('지원 고르기', onTap: _pick),
      ],
      children: [
        StepTitle('먼저 볼 지원', tail: '${state.result!.now.length}건 중 ${review.first.length}건'),
        for (final (i, p) in review.first.indexed) Padding(padding: EdgeInsets.only(top: i == 0 ? 0 : 8), child: _FirstCard(i + 1, p, showVerdict: review.byAi)),
        // AI가 고른 것이 맞지 않으면 사람이 바꿀 수 있게 합니다.
        if (state.hasAiReview) Padding(padding: const EdgeInsets.only(top: 6), child: LinkButton(review.byAi ? 'AI 없이 고른 순서로 보기' : 'AI가 고른 순서로 보기', onTap: () => state.showAiReview(!review.byAi))),
        if (review.cautions.isNotEmpty) ...[
          const SizedBox(height: 24),
          NoticeBox('조심할 것', [for (final c in review.cautions) c.text]),
          if (clashesToTell(state.result!) case final pairs when pairs.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: CompareRows(pairs)),
        ],
        if (review.questions.isNotEmpty) ...[
          const StepTitle('먼저 확인할 것'),
          for (final (x, question, more) in review.questions)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Words(x.short, tail: more > 0 ? '외 $more가지' : '', tailStyle: ts(14, color: C.sub), style: ts(15, weight: w600, color: C.ink)),
                Words(question, style: ts(15.5, color: C.ink)),
              ]),
            ),
        ],
      ],
    );
  }
}

/// 메인화면으로 가고, 지나온 조건 고르기 화면은 닫습니다.
void openMain(BuildContext context) => Navigator.pushAndRemoveUntil(context, MaterialPageRoute<void>(builder: (_) => const MainPage()), (_) => false);

class _Sent extends StatelessWidget {
  const _Sent(this.title, this.items, this.color);
  final String title;
  final List<String> items;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(18)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Words(title, style: ts(15.5, weight: w700, color: C.ink)), const SizedBox(height: 2), Dots(items, color: color)]),
      );
}

class _FirstCard extends StatelessWidget {
  const _FirstCard(this.index, this.pick, {required this.showVerdict});
  final int index;

  /// 규칙이 적은 이유에는 판정이 이미 들어 있어서, AI가 적은 이유일 때만 따로 보여줍니다.
  final bool showVerdict;
  final FirstPick pick;

  @override
  Widget build(BuildContext context) {
    final x = pick.item, info = infoOf(x.field);
    return Tappable(
      onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id))),
      color: C.card,
      radius: 18,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 13, 10, 13),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          IconTile(x.icon, color: info.card, size: 42),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words('$index. ${x.name}', tail: x.who, tailStyle: ts(14, weight: w600, color: info.deep), style: ts(16.5, weight: w700, height: 1.35, color: C.ink)),
              const SizedBox(height: 2),
              Words(pick.reason, style: ts(15, color: C.sub)),
              if (showVerdict) Words(x.verdict.long, style: ts(14, weight: w600, color: x.verdict == Verdict.ok ? C.blue : C.amber)),
            ]),
          ),
          const Padding(padding: EdgeInsets.only(top: 10), child: LineIcon('next', size: 18, color: C.sub)),
        ]),
      ),
    );
  }
}
