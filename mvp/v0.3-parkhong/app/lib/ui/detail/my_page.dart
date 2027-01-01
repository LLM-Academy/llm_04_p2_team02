import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../domain/result.dart';
import '../../domain/steps.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../home/tiles.dart';
import '../profile.dart';
import '../review/pick_page.dart';
import '../review/review_page.dart';
import '../setup/demo_page.dart';
import '../setup/setup_page.dart';
import '../setup/summary_page.dart';
import '../theme.dart';
import 'alarm_page.dart';
import 'news_page.dart';
import 'rows.dart';

/// 마이페이지: 내 조건, 중요한 것, 보는 방식, 타일에 보일 분야, 받은 지원.
class MyPage extends StatelessWidget {
  const MyPage({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, z = r.large ? 1.1 : 1.0;
    final main = r.rank.first.field, off = r.others;
    final fields = [
      main,
      for (final f in supportFields) if (f != main && !off.contains(f) && r.present(f)) f,
      if (main != 'culture') 'culture',
      ...off,
    ];
    final got = [for (final (x, _) in state.received) x], count = state.active.length;

    // 이름과 지금 값, 오른쪽에 바꾸는 버튼.
    Widget card(String name, String text, String what, VoidCallback onTap, {String button = '바꾸기', Widget? below}) => Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: SoftCard(
            padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
            child: Column(children: [
              Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Semantics(header: true, child: Words(name, style: ts(16.5, weight: w700, height: 1.4, z: z))),
                    Words(text, style: ts(15, height: 1.4, color: C.sub, z: z)),
                  ]),
                ),
                const SizedBox(width: 12),
                Tappable(
                  onTap: onTap,
                  label: '$what $button',
                  color: C.plain,
                  radius: 24,
                  child: Container(
                      constraints: const BoxConstraints(minHeight: 48), padding: const EdgeInsets.symmetric(horizontal: 18), alignment: Alignment.center, child: Words(button, style: ts(15, weight: w700, z: z))),
                ),
              ]),
              ?below,
            ]),
          ),
        );

    Widget way(bool list, String icon, String text) {
      final on = state.listView == list;
      return Expanded(
        child: Semantics(
          inMutuallyExclusiveGroup: true,
          checked: on,
          child: Material(
            color: on ? C.picked : C.card,
            clipBehavior: Clip.antiAlias,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1)),
            child: InkWell(
              onTap: () => state.setListView(list),
              child: Container(
                constraints: const BoxConstraints(minHeight: 56),
                child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  LineIcon(icon, color: C.ink),
                  const SizedBox(width: 9),
                  Words(text, style: ts(16, weight: on ? w700 : FontWeight.w400, z: z)),
                ]),
              ),
            ),
          ),
        ),
      );
    }

    return DetailFrame(color: C.plain, title: '마이페이지', z: z, children: [
      Padding(padding: const EdgeInsets.only(bottom: 10), child: SoftCard(color: C.sky, child: _Photo(z: z))),
      card('내 조건', [...tagsOf(r.answers), if (r.stage != null) stageNames[r.stage!]].join(' · '), '내 조건', () => Navigator.push(context, SummaryPage.route())),
      card('중요한 것', priorityText(r, (f) => infoOf(f).name), '중요한 것', () async {
        final changed = await Navigator.push(context, SetupPage.route(SetupStep.priority, draft: state.answers));
        if (changed == null) return;
        state
          ..answers = changed
          ..apply();
      }),
      card('내 계획', count == 0 ? '진행 중인 지원이 없어요' : '진행 중인 지원 $count건', count == 0 ? '담을 지원' : '담은 지원', () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const PickPage(fixing: true))), button: count == 0 ? '고르기' : '바꾸기',
          below: LinkButton('추천 다시 받기', onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const ReviewPage(again: true))))),
      card('알림', state.alarm.on ? '${state.alarm.when.text} ${timeText(state.alarm.hour, state.alarm.minute)}' : '꺼져 있어요', '알림', () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const AlarmPage()))),
      card('새 소식', '${state.catalog.checkedAt.month}월 ${state.catalog.checkedAt.day}일에 확인한 자료예요', '새 소식', () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const NewsPage())), button: '보기'),
      Section('보는 방식', z: z, children: [
        Row(children: [way(false, 'tiles', '타일'), const SizedBox(width: 8), way(true, 'list', '리스트')]),
      ]),
      Section('타일에 보일 분야', z: z, children: [
        Words('꺼도 리스트에서는 볼 수 있어요.', style: ts(14.5, color: C.sub, z: z)),
        ...divided([
          for (final f in fields)
            MergeSemantics(
              child: Container(
                constraints: BoxConstraints(minHeight: 60 * z),
                child: Row(children: [
                  IconTile(infoOf(f).icon, color: off.contains(f) ? C.plain : infoOf(f).card, size: 38),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Words(infoOf(f).name, style: ts(16, weight: w600, height: 1.35, z: z)),
                      Words(
                          f == main
                              ? '추천 1순위라 끌 수 없어요'
                              : off.contains(f)
                                  ? otherText(state, f)
                                  : f == 'culture'
                                      ? '행사 ${r.culture.length}개'
                                      : '${r.inField(f).length}건',
                          style: ts(14, height: 1.35, color: C.sub, z: z)),
                    ]),
                  ),
                  Switch(value: f == main || r.shown(f, state.fieldChoice), activeTrackColor: C.strong, onChanged: f == main ? null : (on) => state.showField(f, on)),
                ]),
              ),
            ),
        ]),
      ]),
      Section(got.isEmpty ? '받은 지원' : '받은 지원 ${got.length}건', z: z, children: [
        got.isEmpty ? Words('아직 없어요. 내 계획에서 "받았어요"를 고르면 여기에 모여요.', style: ts(14.5, color: C.sub, z: z)) : SupportRows(got, z: z),
      ]),
      Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Words(state.privacy, style: ts(14, color: C.sub, z: z))),
      LinkButton('저장한 내용 모두 지우기', color: const Color(0xffa6373f), onTap: () => _forget(context, state)),
    ]);
  }
}

/// 프로필 사진 넣기. 이름은 묻지 않습니다.
class _Photo extends StatelessWidget {
  const _Photo({required this.z});
  final double z;

  Future<void> _choose(BuildContext context, AppState state) async {
    if (await state.choosePhoto() || !context.mounted) return;
    ScaffoldMessenger.of(context)
      ..clearSnackBars()
      ..showSnackBar(const SnackBar(content: Words('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.')));
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), none = state.photo == null;
    return Row(children: [
      Expanded(
        child: Tappable(
          onTap: () => _choose(context, state),
          label: none ? '사진 넣기' : '사진 바꾸기',
          radius: 12,
          child: Row(children: [
            Avatar(size: 72 * z),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Words(none ? '사진 넣기' : '사진 바꾸기', style: ts(17, weight: w700, z: z)),
                Words('이 기기에만 저장해요.', style: ts(14, z: z)),
              ]),
            ),
          ]),
        ),
      ),
      if (!none)
        Tappable(
          onTap: state.removePhoto,
          label: '사진 지우기',
          radius: 24,
          child: Container(constraints: const BoxConstraints(minHeight: 48, minWidth: 48), padding: const EdgeInsets.symmetric(horizontal: 12), alignment: Alignment.center, child: Words('지우기', style: ts(15, weight: w600, z: z))),
        ),
    ]);
  }
}

Future<void> _forget(BuildContext context, AppState state) async {
  final yes = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      title: Words('모두 지울까요?', style: ts(20, weight: w700)),
      content: Words('고른 조건, 내 계획, 알림, 사진이 모두 지워지고 처음 화면으로 돌아가요. 되돌릴 수 없어요.', style: ts(16)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: Words('그대로 두기', style: ts(16, weight: w600, color: C.sub))),
        TextButton(onPressed: () => Navigator.pop(context, true), child: Words('모두 지우기', style: ts(16, weight: w700, color: const Color(0xffa6373f)))),
      ],
    ),
  );
  if (yes != true || !context.mounted) return;
  // 화면을 먼저 바꾸고 지워야, 지운 내용을 그리려고 하지 않습니다.
  Navigator.pushAndRemoveUntil(context, MaterialPageRoute<void>(builder: (_) => firstPage(state)), (_) => false);
  WidgetsBinding.instance.addPostFrameCallback((_) => state.forget());
}
