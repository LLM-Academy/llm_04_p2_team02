import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/household.dart';
import '../../domain/result.dart';
import '../../domain/extra_rules.dart';
import '../../domain/steps.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../more/more_popup.dart';
import '../review/review_page.dart';
import '../screen.dart';
import '../theme.dart';
import 'controls.dart';
import 'gu_map.dart';
import 'priority_step.dart';
import 'start_step.dart';

/// 조건 고르기 한 화면. 화면마다 한 가지만 묻습니다.
///
/// [draft]가 있으면 이미 고른 답을 고치는 중이라, 바꾼 답을 돌려주고 닫힙니다.
class SetupPage extends StatefulWidget {
  const SetupPage(this.step, {super.key, this.draft});
  final SetupStep step;
  final Answers? draft;

  static Route<Answers> route(SetupStep step, {Answers? draft}) => MaterialPageRoute(builder: (_) => SetupPage(step, draft: draft?.copy()));

  @override
  State<SetupPage> createState() => _SetupPageState();
}

class _SetupPageState extends State<SetupPage> {
  late final Answers a = widget.draft ?? AppScope.read(context).answers;
  final _questions = <String, GlobalKey>{};
  String? _error;

  SetupStep get step => widget.step;
  bool get fixing => widget.draft != null;

  GlobalKey _key(String question) => _questions[question] ??= GlobalKey();

  void _show(String question) => WidgetsBinding.instance.addPostFrameCallback((_) {
        final target = _questions[question]?.currentContext;
        if (target == null || !target.mounted) return;
        final still = MediaQuery.disableAnimationsOf(target);
        for (final policy in const [ScrollPositionAlignmentPolicy.keepVisibleAtEnd, ScrollPositionAlignmentPolicy.keepVisibleAtStart]) {
          Scrollable.ensureVisible(target, alignmentPolicy: policy, duration: still ? Duration.zero : const Duration(milliseconds: 220));
        }
      });

  /// 부모님과 따로 사는지, 가구 소득을 볼 지원이 있는지. 앞의 답을 다 골랐을 때만 셉니다.
  HouseholdNeed get _need {
    final state = AppScope.read(context);
    return householdNeed(Result(a, state.catalog, state.clock()));
  }

  bool get _asksHousehold => switch (_need) { (:final apart, :final percents) => apart || percents.isNotEmpty };

  SetupStep get _after => switch (step) {
        SetupStep.family when _asksHousehold => SetupStep.household,
        SetupStep.household => SetupStep.extra,
        _ => flowSteps[flowSteps.indexOf(step) + 1],
      };

  void _change(VoidCallback change) {
    final before = step.missing(a).toSet();
    setState(() {
      change();
      _error = null;
    });
    // 답을 골라 새로 열린 질문이 보이게
    final opened = step.missing(a).where((q) => !before.contains(q));
    if (opened.isNotEmpty) _show(opened.first);
  }

  Future<void> _next() async {
    final missing = step.missing(a);
    if (missing.isNotEmpty) {
      setState(() => _error = '아직 안 고른 항목: ${{for (final q in missing) questionNames[q]!}.join(', ')}');
      return _show(missing.first);
    }
    FocusScope.of(context).unfocus();
    if (fixing) return Navigator.pop(context, a);
    if (step == SetupStep.priority) {
      final state = AppScope.read(context)
        ..answers = a
        ..apply();
      // 지원마다 따로 보는 조건은 여기서 한 번만 묻습니다. 나중에 메인화면 위의 버튼으로 다시 열 수 있습니다.
      if (!state.moreShown && state.moreQuestions.isNotEmpty) {
        await showMore(context, flow: true);
        if (!mounted) return;
      }
      unawaited(Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const ReviewPage())));
      return;
    }
    unawaited(Navigator.push(context, SetupPage.route(_after)));
  }

  Widget _ask(String key, String title, List<(String, String)> options, int columns, {String? hint, double top = 22, bool wideFirst = false}) => Question(
        title,
        key: _key(key),
        hint: hint,
        top: top,
        child: Choices(options: options, value: a[key], columns: columns, wideFirst: wideFirst, onChanged: (v) => _change(() => a.choose(key, v))),
      );

  /// 고른 칸 안에서 이어 묻는 질문은 간격을 조금 줄입니다.
  Widget _sub(String key, String title, List<(String, String)> options, int columns, {String? hint}) => _ask(key, title, options, columns, hint: hint, top: 14);

  static List<(String, String)> _places({String? except}) => [for (final g in guNames) if (g != except) (g, g), (outside, outside)];

  List<Widget> _content() => switch (step) {
        SetupStep.start => const [],
        SetupStep.me => _me(),
        SetupStep.sex => [_ask(Q.sex, '', const [('f', '여성'), ('m', '남성'), ('na', '비공개')], 1)],
        SetupStep.live => _live(),
        SetupStep.gu => [const SizedBox(height: 20), GuMap(key: _key(Q.gu), value: a.gu, onChanged: (g) => _change(() => a.choose(Q.gu, g)))],
        SetupStep.job => _job(),
        SetupStep.family => _family(),
        SetupStep.priority => [
            PriorityStep(
              result: Result(a, AppScope.read(context).catalog, AppScope.read(context).clock()),
              onToggle: (f, on) => setState(() => on ? a.priority.add(f) : a.priority.remove(f)),
              onReset: () => setState(a.priority.clear),
            ),
          ],
        SetupStep.work => [
            _ask(Q.company, '회사 종류', const [('sme', '중소기업'), ('big', '대기업\n공공기관'), ('unknown', '모름')], 3),
            _ask(Q.income, '내 연소득', incomeOptions, 2, hint: '세금 떼기 전'),
          ],
        SetupStep.shop => [
            _ask(Q.staff, '직원', const [('none', '없음'), ('some', '있음')], 2),
            _ask(Q.sales, '2025년 매출', const [('under', '1억 400만 원 미만'), ('over', '그 이상'), ('unknown', '모름')], 2, wideFirst: true),
            _ask(Q.insurance, '고용보험이나 산재보험', const [('yes', '가입함'), ('no', '안 함'), ('unknown', '모름')], 3),
          ],
        SetupStep.house => [
            _ask(Q.rent, '집 계약', const [('월세', '월세'), ('전세', '전세'), ('unknown', '아직 몰라요')], 3),
            _ask(Q.house, '내 이름으로 된 집', const [('no', '없어요'), ('yes', '있어요')], 2),
          ],
        SetupStep.household => _household(),
        SetupStep.extra => _extra(),
        SetupStep.parent => [
            _ask(Q.who, '누구를 모시나요?', const [('어머니', '어머니'), ('아버지', '아버지'), ('두 분', '두 분')], 3),
            Question(
              '나이',
              hint: '두 분이면 나이가 많은 분',
              child: AgeStepper(value: a.parentAge, min: 60, max: 99, initial: 70, label: '부모님 나이', small: true, onChanged: (n) => _change(() => a.parentAge = n)),
            ),
            if (a[Q.parentSame] == 'no') _ask(Q.parentHome, '어떻게 사세요?', [if (a[Q.who] != '두 분') ('alone', '혼자'), const ('couple', '두 분이 함께')], a[Q.who] == '두 분' ? 1 : 2),
          ],
      };

  /// 모두 안 골라도 되는 질문이라, 고른 것을 다시 누르면 풀립니다.
  List<Widget> _household() {
    final need = _need, state = AppScope.read(context), people = int.tryParse(a[Q.people] ?? '');
    Widget ask(String key, String title, List<(String, String)> options, int columns, {String? hint}) => Question(
          title,
          key: _key(key),
          hint: hint,
          child: Choices(options: options, value: a[key], columns: columns, onChanged: (v) {
            final on = a[key] != v;
            _change(() => on ? a.choose(key, v) : a[key] = null);
            if (key == Q.people) {
              if (!on) _change(() => a[Q.monthly] = null);
              if (on) _show(Q.monthly);
            }
          }),
        );
    return [
      if (need.apart) ask(Q.apart, '부모님과 따로 사나요?', const [('yes', '따로 살아요'), ('no', '함께 살아요')], 2),
      if (need.percents.isNotEmpty) ...[
        ask(Q.people, '나까지 몇 명이 함께 사나요?', peopleOptions, 3),
        if (people != null)
          ask(Q.monthly, '모두 합친 한 달 소득', incomeBands(medianFor(state.catalog, state.today), people, need.percents), 2, hint: '세금 떼기 전'),
        const SizedBox(height: 14),
        Words('주민등록이나 건강보험에 함께 올라 있는 가족을 세어 주세요. 지원마다 세는 방법이 조금 달라요.', style: ts(14.5, color: C.sub)),
      ],
    ];
  }

  List<Widget> _me() {
    final (tip, strong) = ageTip(a.age);
    return [
      const SizedBox(height: 30),
      AgeStepper(key: _key('age'), value: a.age, min: 15, max: 99, initial: 27, label: '만 나이', onChanged: (n) => _change(() => a.age = n)),
      const SizedBox(height: 32),
      Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: AgeLine(a.age)),
      Semantics(
        liveRegion: true,
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          decoration: BoxDecoration(color: strong ? const Color(0xfffdf2d8) : C.picked, borderRadius: BorderRadius.circular(12)),
          child: Words(tip, style: ts(16, color: strong ? const Color(0xff6f4800) : C.ink)),
        ),
      ),
    ];
  }

  List<Widget> _live() => [
        const SizedBox(height: 14, key: ValueKey('top')),
        Column(key: _key(Q.live), children: [
          PickCard(
            title: '광주에 살아요',
            icon: 'home',
            on: a[Q.live] == 'yes',
            onTap: () => _change(() => a.choose(Q.live, 'yes')),
            child: Question(
              '최근이나 곧 이사하나요?',
              top: 14,
              child: Choices(
                columns: 2,
                wideFirst: true,
                value: a[Q.since],
                options: const [('no', '아니요, 계속 살고 있어요'), ('0', '곧 이사해요'), ('1', '2주 안에 했어요'), ('2', '한 달 안에 했어요'), ('3', '3개월 안에 했어요')],
                // 안 고르고 넘어가면 "계속 살고 있어요"와 같게 봅니다. 다시 누르면 풀림
                onChanged: (v) => _change(() => a[Q.since] = a[Q.since] == v ? null : v),
              ),
            ),
          ),
          PickCard(
            title: '아직 다른 지역에 살아요',
            subtitle: '광주로 이사할 거예요',
            icon: 'key',
            on: a[Q.live] == 'no',
            onTap: () => _change(() => a.choose(Q.live, 'no')),
            child: _sub(Q.when, '언제 이사하나요?', const [('m1', '한 달 안'), ('m3', '3개월 안'), ('later', '3개월 뒤'), ('unk', '아직 몰라요')], 2),
          ),
        ]),
      ];

  List<Widget> _job() {
    Widget place(String same, String where, String what) => Column(children: [
          _sub(same, '$what도 ${a.gu}에 있나요?', const [('yes', '네'), ('no', '다른 곳이에요')], 2),
          if (a[same] == 'no') _sub(where, '${what == '직장' ? '직장은' : '가게는'} 어디에 있나요?', _places(except: a.gu), 3),
        ]);
    PickCard card(String v, String title, String icon, Color tint, String? subtitle, Widget child) =>
        PickCard(title: title, subtitle: subtitle, icon: icon, tint: tint, on: a[Q.job] == v, onTap: () => _change(() => a.choose(Q.job, v)), child: child);
    return [
      const SizedBox(height: 14),
      Column(key: _key(Q.job), children: [
        card('work', '직장에 다녀요', 'job', C.lilac, null, place(Q.workSame, Q.workGu, '직장')),
        card('self', '가게를 해요', 'store', C.apricot, '소상공인 · 자영업', place(Q.shopSame, Q.shopGu, '가게')),
        card('none', '지금은 일하지 않아요', 'clip', C.mint, '구직 중 · 학생 · 쉬는 중', _sub(Q.now, '지금은 어떤가요?', [for (final e in nowNames.entries) (e.key, e.value)], 3)),
      ]),
    ];
  }

  List<Widget> _extra() => [
        const SizedBox(height: 14),
        for (final (i, key) in extraChoices(a).indexed)
          PickCard(title: extraGroups[key]!.ask, icon: extraGroups[key]!.icon, tint: C.soft[i % C.soft.length], many: true, slim: true, on: a.extra.contains(key), onTap: () => _change(() => a.extra.contains(key) ? a.extra.remove(key) : a.extra.add(key))),
        const SizedBox(height: 6),
        Words('고른 것은 저장하지 않아요. 앱을 닫으면 지워져요.', style: ts(14.5, color: C.sub)),
      ];

  List<Widget> _family() {
    final now = AppScope.read(context).clock(), year = now.year;
    final lastMonth = a.kidYear == year ? now.month : 12; // 아직 오지 않은 달은 빼고 보여줌
    PickCard card(String k, String title, String icon, Color tint, {String? subtitle, Widget? child}) =>
        PickCard(title: title, subtitle: subtitle, icon: icon, tint: tint, many: true, on: a.has(k), onTap: () => _change(() => a.toggleFamily(k, !a.has(k))), child: child);
    return [
      const SizedBox(height: 14),
      Column(key: _key('family'), children: [
        card('parent', '부모님을 모셔요', 'senior', C.rose,
            subtitle: '65세 이상',
            child: Column(children: [
              _sub(Q.parentSame, '부모님은 어디에 사세요?', const [('yes', '나와 같은 집'), ('no', '다른 곳')], 2),
              if (a[Q.parentSame] == 'no') _sub(Q.parentGu, '부모님이 사는 곳', _places(), 3),
            ])),
        card('kid', '아이를 키워요', 'baby', C.pink,
            child: Column(children: [
              Question(
                '막내가 태어난 달',
                key: _key('kid'),
                top: 14,
                child: Row(children: [
                  Expanded(
                      flex: 5,
                      child: PickNumber(unit: '년', label: '태어난 해', values: [for (var y = year; y > year - 19; y--) y], value: a.kidYear, onChanged: (v) => _change(() {
                        a.kidYear = v;
                        if (v == year && (a.kidMonth ?? 0) > now.month) a.kidMonth = null;
                      }))),
                  const SizedBox(width: 8),
                  Expanded(
                      flex: 4,
                      child: PickNumber(unit: '월', label: '태어난 달', values: [for (var m = 1; m <= lastMonth; m++) m], value: a.kidMonth, onChanged: (v) => _change(() => a.kidMonth = v))),
                ]),
              ),
              _sub(Q.nth, '몇째 아이인가요?', const [('1', '첫째'), ('2', '둘째'), ('3', '셋째 이상')], 3),
              if (a.stage == null) _sub(Q.lived, '${a.gu}에 산 기간', const [('lt6', '6개월 안 됨'), ('ge6', '6개월 넘음')], 2),
            ])),
        card('preg', a[Q.sex] == 'm' ? '배우자가 임신 중이에요' : '임신 중이에요', 'care', C.coral,
            child: a.gu == '서구' ? _sub(Q.weeks, '임신 주수', const [('lt16', '16주 안 됨'), ('ge16', '16주 넘음')], 2, hint: '서구는 16주부터 받는 것이 있어요') : null),
        card('wed', '예비 부부예요', 'ring', C.lilac),
        card('multi', '다문화 가족이에요', 'people', C.aqua, subtitle: '이 답은 저장하지 않아요'),
        PickCard(title: '해당하는 가족이 없어요', many: true, on: a.noFamily, onTap: () => _change(() => a.setNoFamily(!a.noFamily))),
      ]),
    ];
  }

  @override
  Widget build(BuildContext context) {
    if (step == SetupStep.start) return PageFrame(body: SafeArea(child: StartScreen(title: step.title(a), subtitle: step.subtitle, button: BigButton(step.button(a), onTap: _next))));
    final segment = step.segment;
    final part = segment == 3 ? const [SetupStep.family, SetupStep.household] : [for (final s in flowSteps) if (s.segment == segment) s];
    return PageFrame(
      body: SafeArea(
        child: SplitFrame(
          top: Column(children: [
                  if (segment != null && !fixing)
                    ExcludeSemantics(
                      child: Row(children: [
                        for (var i = 0; i < segments.length; i++) ...[
                          if (i > 0) const SizedBox(width: 6),
                          Expanded(
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(4),
                              child: LinearProgressIndicator(
                                minHeight: 6,
                                value: segment > i ? 1 : segment < i ? 0 : (part.indexOf(step) + 1) / part.length,
                                color: C.strong,
                                backgroundColor: C.line,
                              ),
                            ),
                          ),
                        ],
                      ]),
                    ),
                  Row(children: [
                    BackLink(fixing ? '내 조건' : '이전'),
                    const SizedBox(width: 8),
                    Expanded(
                      child: segment != null && !fixing
                          ? FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerRight, child: Words('${segments[segment]} ${segment + 1} / ${segments.length}', style: ts(15, color: C.sub)))
                          : const SizedBox(),
                    ),
                  ]),
                ]),
          title: [
            Semantics(header: true, child: Words(step.title(a), style: ts(27, weight: w700, height: 1.38, spacing: -.5, color: C.ink))),
            const SizedBox(height: 8),
            Words(step.subtitle, style: ts(15.5, color: C.sub)),
          ],
          bottom: Column(mainAxisSize: MainAxisSize.min, children: [
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Semantics(liveRegion: true, child: Words(_error!, textAlign: TextAlign.center, style: ts(15, weight: w600, color: const Color(0xff8a5a00)))),
              ),
            BigButton(fixing ? (step.optional && step.value(a).isEmpty ? '건너뛰기' : '이렇게 바꾸기') : step.button(a), waiting: step.missing(a).isNotEmpty, onTap: _next),
          ]),
          children: _content(),
        ),
      ),
    );
  }
}

/// 왼쪽 위의 뒤로 가기.
class BackLink extends StatelessWidget {
  const BackLink(this.text, {super.key, this.color = C.ink, this.z = 1});
  final String text;
  final Color color;
  final double z;

  @override
  Widget build(BuildContext context) => Transform.translate(
        offset: const Offset(-6, 0),
        child: Tappable(
          onTap: () => Navigator.maybePop(context),
          radius: 24,
          child: Container(
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsets.only(right: 10),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              LineIcon('back', size: 20, color: color),
              const SizedBox(width: 3),
              Words(text, style: ts(15, weight: w600, color: color, z: z)),
            ]),
          ),
        ),
      );
}
