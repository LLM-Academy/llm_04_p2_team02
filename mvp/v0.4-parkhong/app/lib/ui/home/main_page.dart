import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../domain/answers.dart';
import '../../state/app_state.dart';
import '../benefits.dart';
import '../common.dart';
import '../detail/my_page.dart';
import '../links.dart';
import '../more/more_popup.dart';
import '../otter.dart';
import '../profile.dart';
import '../screen.dart';
import '../theme.dart';
import 'list_view.dart';
import 'tile_grid.dart';

/// 메인화면. 오른쪽에서 왼쪽으로 넘기면 리스트, 왼쪽에서 오른쪽으로 넘기면 타일입니다.
class MainPage extends StatefulWidget {
  const MainPage({super.key});

  @override
  State<MainPage> createState() => _MainPageState();
}

class _MainPageState extends State<MainPage> {
  late int _at = AppScope.read(context).listView ? 1 : 0;
  late final _pages = PageController(initialPage: _at);

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  /// 마이페이지나 뒤로 가기로 보는 방식이 바뀌었으면 그쪽으로 넘깁니다.
  void _follow(bool list) {
    final to = list ? 1 : 0;
    if (_at == to) return;
    _at = to;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_pages.hasClients) return;
      final here = ModalRoute.of(context)?.isCurrent ?? true;
      if (here && !MediaQuery.disableAnimationsOf(context)) {
        _pages.animateToPage(to, duration: const Duration(milliseconds: 260), curve: Curves.easeOutCubic);
      } else {
        _pages.jumpToPage(to);
      }
    });
  }

  void _turned(AppState state, int page) {
    if (_at == page) return;
    _at = page;
    state.setListView(page == 1);
  }

  void _turn(int page) {
    if (_pages.hasClients) _pages.animateToPage(page, duration: const Duration(milliseconds: 260), curve: Curves.easeOutCubic);
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!;
    final z = !r.large ? 1.0 : MediaQuery.sizeOf(context).width < 380 ? 1.05 : 1.2;
    final screen = Screen.of(context), side = screen.wide ? 24.0 : 16.0;
    _follow(state.listView);
    Widget header(double z) => _Top(state: state, z: z, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [_Profile(z: z, tags: [...tagsOf(r.answers), if (r.stage != null) stageNames[r.stage!]].join(' · ')), MoreBar(z: z)]));
    Widget foot(double z) => Words('${r.today.month}월 ${r.today.day}일 기준이에요. 최종 자격은 담당 기관이 정합니다.', style: ts(14, color: C.sub, z: z));
    final tiles = LayoutBuilder(
      builder: (context, box) => SingleChildScrollView(
        key: const PageStorageKey('tiles'),
        padding: EdgeInsets.fromLTRB(side, 14, side, 8),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1000),
            child: MediaQuery.withClampedTextScaling(
              maxScaleFactor: 1.4,
              child: FillBetween(
                height: box.maxHeight - 22,
                top: Padding(padding: const EdgeInsets.only(bottom: 6), child: header(z * screen.zoom)),
                middle: TileGrid(z: z),
                bottom: Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [BenefitsCard(z: z * screen.zoom, peek: true), const SizedBox(height: 10), foot(screen.zoom)]),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    final list = Column(children: [
      Expanded(child: PageBody(child: SupportList(header: header(z), foot: foot(1), z: z))),
      const _ChatBar(),
    ]);
    return PopScope(
      canPop: !state.listView, // 리스트에서 뒤로 가면 타일로
      onPopInvokedWithResult: (popped, _) {
        if (!popped) state.setListView(false);
      },
      child: PageFrame(
        body: SafeArea(
          // 키보드로는 왼쪽, 오른쪽 화살표로 넘깁니다.
          child: CallbackShortcuts(
            bindings: {const SingleActivator(LogicalKeyboardKey.arrowRight): () => _turn(1), const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _turn(0)},
            child: Focus(
              autofocus: true,
              child: Column(children: [
                Expanded(
                  child: ScrollConfiguration(
                    // 컴퓨터에서는 마우스로 끌어서 넘깁니다.
                    behavior: ScrollConfiguration.of(context).copyWith(dragDevices: PointerDeviceKind.values.toSet()),
                    child: PageView(controller: _pages, onPageChanged: (page) => _turned(state, page), children: [tiles, list]),
                  ),
                ),
                _Dots(list: state.listView, hint: !state.swiped, z: z),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// 옆에 화면이 하나 더 있다는 표시. 처음에는 넘기는 방법도 적습니다.
class _Dots extends StatelessWidget {
  const _Dots({required this.list, required this.hint, required this.z});
  final bool list, hint;
  final double z;

  @override
  Widget build(BuildContext context) {
    Widget dot(bool on) => AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: on ? 18 : 7,
          height: 7,
          margin: const EdgeInsets.symmetric(horizontal: 3),
          decoration: BoxDecoration(color: on ? C.strong : const Color(0xffc4b894), borderRadius: BorderRadius.circular(4)),
        );
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: list ? '리스트로 보는 중. 두 화면 중 두 번째' : '타일로 보는 중. 두 화면 중 첫 번째. 옆으로 넘기면 리스트로 볼 수 있어요',
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 5, 16, 9),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          dot(!list),
          dot(list),
          if (hint) Flexible(child: Padding(padding: const EdgeInsets.only(left: 8), child: MediaQuery.withClampedTextScaling(maxScaleFactor: 1.4, child: Words('옆으로 넘기면 리스트로 볼 수 있어요', style: ts(14, height: 1.3, color: C.sub))))),
        ]),
      ),
    );
  }
}

/// 머리글과, 새 자료를 받았을 때 그 위에 나오는 알림줄.
class _Top extends StatelessWidget {
  const _Top({required this.state, required this.z, required this.child});
  final AppState state;
  final double z;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (state.waiting == null) return child;
    final n = state.waitingCount;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Tappable(
        onTap: state.useUpdate,
        color: C.sky,
        radius: 18,
        child: Container(
          constraints: const BoxConstraints(minHeight: 50),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(children: [
            const IconTile('bell', size: 34),
            const SizedBox(width: 10),
            Expanded(child: Words(n > 0 ? '나에게 맞는 새 지원이 $n건 왔어요' : '지원 내용이 새로 바뀌었어요', style: ts(15, weight: w600, height: 1.3, z: z))),
            const SizedBox(width: 8),
            Words('보기', style: ts(15, weight: w700, z: z)),
          ]),
        ),
      ),
      const SizedBox(height: 10),
      child,
    ]);
  }
}

/// 앱 이름, 내 조건, 프로필. 어디를 눌러도 마이페이지가 열립니다.
class _Profile extends StatelessWidget {
  const _Profile({required this.tags, required this.z});
  final String tags;
  final double z;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Tappable(
          key: const ValueKey('profile'),
          onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const MyPage())),
          label: '$appName. 마이페이지, $tags',
          radius: 8,
          child: Container(
            constraints: const BoxConstraints(minHeight: 50),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Words(appName, tail: appNameMeaning, tailStyle: ts(14, height: 1.35, color: C.sub, z: z), style: ts(20, weight: w700, height: 1.35, z: z)),
                  // 보통 글자에서는 한 줄로. 글자를 크게 했으면 다 보이게 줄을 바꿉니다.
                  Words(tags, maxLines: MediaQuery.textScalerOf(context).scale(16) > 17 ? 3 : 1, overflow: TextOverflow.ellipsis, style: ts(14, color: C.sub, z: z)),
                ]),
              ),
              const SizedBox(width: 10),
              Words('마이페이지', style: ts(15, weight: w700, color: C.blue, z: z)),
              const SizedBox(width: 8),
              Avatar(size: 44 * z.clamp(1, 1.3)),
            ]),
          ),
        ),
      );
}

/// 리스트로 볼 때만 아래에 붙는 채팅 버튼. 타일로 볼 때는 타일로 들어 있습니다.
class _ChatBar extends StatelessWidget {
  const _ChatBar();

  @override
  Widget build(BuildContext context) {
    final low = Screen.of(context).low;
    return PageBody(
      heightFactor: 1,
      child: Padding(
        padding: EdgeInsets.fromLTRB(16, low ? 5 : 8, 16, low ? 0 : 4),
        child: BigButton('채팅으로 물어보기', lead: const OtterFace(size: 36), onTap: () => openLink(context, chatUrl)),
      ),
    );
  }
}
