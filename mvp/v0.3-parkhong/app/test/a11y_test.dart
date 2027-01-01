// 접근성: 누르는 자리의 크기, 버튼의 이름, 글자와 바탕의 색 차이.
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/alarm_page.dart';
import 'package:gwangcle/ui/detail/field_page.dart';
import 'package:gwangcle/ui/detail/item_page.dart';
import 'package:gwangcle/ui/detail/my_page.dart';
import 'package:gwangcle/ui/detail/news_page.dart';
import 'package:gwangcle/ui/detail/plan_item_page.dart';
import 'package:gwangcle/ui/detail/plan_page.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/more/more_popup.dart';
import 'package:gwangcle/ui/review/pick_page.dart';
import 'package:gwangcle/ui/review/review_page.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/setup/summary_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  /// 어머니를 모시고, 단계마다 지원이 하나씩 있고, 오늘 물어볼 것도 있는 현우.
  AppState hyunwoo({bool list = false}) {
    final s = appState(catalog, today: DateTime(2027, 1, 11), alarms: FakeAlarms(), askAi: (_) async => null).state
      ..answers = examples[2].$2()
      ..listView = list
      ..apply();
    void put(String id, Stage stage, int day, [DateTime? on]) => s.restore(s.result!.find(id), Progress(stage, since: DateTime(2027, 1, day), on: on));
    put('a20', Stage.applying, 8);
    put('c9', Stage.picked, 10);
    put('c1', Stage.waiting, 5, DateTime(2027, 1, 20));
    put('c12', Stage.selected, 9, DateTime(2027, 1, 13));
    put('c15', Stage.done, 9);
    put('a25', Stage.later, 9);
    return s;
  }

  final pages = <String, Widget>{
    for (final s in SetupStep.values) '조건 ${s.label}': SetupPage(s),
    '내 조건': const SummaryPage(),
    'AI에게 물어보기': const ReviewPage(),
    '지원 고르기': const PickPage(),
    '메인': const MainPage(),
    '내 계획': const PlanPage(),
    for (final id in ['a20', 'c9', 'c1', 'c12', 'c15', 'a25']) '내 계획 $id': PlanItemPage(id),
    '알림': const AlarmPage(),
    '새 소식': const NewsPage(),
    '마이페이지': const MyPage(),
    '분야': const FieldPage('senior'),
    '마감된 지원': const FieldPage('closed'),
    '지원': const ItemPage('c9'),
    '행사': const ItemPage('e1'),
    '몇 가지 더': const MorePopup(),
  };

  for (final MapEntry(key: name, value: page) in {...pages, '리스트': const MainPage()}.entries) {
    testWidgets(name, (t) async {
      final handle = t.ensureSemantics();
      setScreen(t, const Size(390, 844));
      final state = hyunwoo(list: name == '리스트');
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: page)));
      await t.pumpAndSettle();
      for (final rule in [androidTapTargetGuideline, labeledTapTargetGuideline]) {
        await expectLater(t, meetsGuideline(rule), reason: rule.description);
      }
      handle.dispose();
    });
  }

  // 그림에서 재는 검사는 얇은 한글을 잘못 재는 일이 있어, 실제로 쓰는 색끼리 계산합니다. 작은 글은 4.5 이상이어야 합니다.
  test('글자와 바탕의 색 차이가 충분하다', () {
    const page = Color(0xfff5e8c0); // 화면 바탕에서 가장 진한 아래쪽
    final pairs = <String, (Color, Color)>{
      for (final (name, back) in const [('바탕', C.paper), ('바탕 아래쪽', page), ('흰 카드', C.card), ('고른 칸', C.picked), ('인용', C.quote)]) ...{
        '본문/$name': (C.ink, back),
        '작은 글/$name': (C.sub, back),
        '파란 글/$name': (C.blue, back),
        '노란 글/$name': (C.amber, back),
      },
      '파란 글/파란 바탕': (C.blue, C.blueBg), '노란 글/노란 바탕': (C.amber, C.amberBg), '회색 글': (C.grayInk, C.gray), '큰 버튼': (C.onStrong, C.strong), //
      for (final f in fieldInfo.values) ...{
        '${f.name} 타일': (C.ink, f.card),
        '${f.name} 글': (f.deep, C.card),
        '${f.name} 글/고른 칸': (f.deep, C.picked),
        '${f.name} 글/바탕': (f.deep, page),
      },
      for (final (i, c) in C.soft.indexed) '파스텔 $i': (C.ink, c),
    };
    pairs.forEach((name, p) {
      final a = p.$1.computeLuminance(), b = p.$2.computeLuminance();
      expect((a > b ? a + .05 : b + .05) / (a > b ? b + .05 : a + .05), greaterThanOrEqualTo(4.5), reason: name);
    });
  });
}
