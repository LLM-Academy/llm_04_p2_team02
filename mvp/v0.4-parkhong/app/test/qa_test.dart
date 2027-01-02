// 팀 QA(docs/qa/qa-1230.md)에서 나온 것이 다시 생기지 않는지.
import 'dart:io';

import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/ui/common.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/review.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/domain/support.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/field_page.dart';
import 'package:gwangcle/ui/detail/item_page.dart';
import 'package:gwangcle/ui/detail/plan_page.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/shrink_to_fit.dart';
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
  final today = DateTime(2026, 12, 30);

  Future<void> open(WidgetTester t, AppState state, Widget page) async {
    setScreen(t, const Size(390, 1800));
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: page)));
    await t.pumpAndSettle();

  }

  testWidgets('D1 시연 대본대로 세 건을 담아도 바뀌었다고 하지 않는다', (t) async {
    final (:state, opened: _) = appState(catalog, today: today);
    state..answers = examples[0].$2()..apply();
    for (final p in state.review!.first) {
      state.move(p.item, Stage.picked);
    }
    expect([for (final (x, _) in state.active) x.id], ['a3', 'a20', 'a6']);
    await open(t, state, const PlanPage());
    expect(wordHas('바뀌었어요'), findsNothing);
  });

  test('D2 광산 청년온가는 충원될 때까지라 마감으로 보내지 않는다', () {
    final a = Answers(age: 28, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '광산구', Q.job: 'none', Q.now: 'seek'});
    final x = Result(a, catalog, today).find('a4');
    expect((x.open, x.verdict, x.field), (true, Verdict.check, 'home'));
    expect(x.ask, ['지금도 모집하는지 전화로 확인하세요. (062-710-7717)']);
  });

  test('B4 함께 받을 수 없는 지원은 양쪽에서 알려 준다', () {
    final all = Result(Answers(age: 28, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'none', Q.now: 'seek'}), catalog, today).supports;
    Set<String> of(String id) => {for (final o in all) if (inConflict(all.firstWhere((x) => x.id == id), o)) o.id};
    expect([for (final id in ['a1', 'a2', 'a24', 'a21', 'a25']) of(id)], [{'a2'}, {'a1'}, {'a21', 'a25'}, {'a24'}, {'a24'}]);
  });

  test('B5 버팀목 전세대출의 나머지 조건도 확인하게 한다', () {
    Support? at(int age) => Result(Answers(age: age, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'work', Q.workSame: 'yes'}), catalog, today).findOrNull('a2');
    for (final t in ['보증금의 5% 이상', '주택담보대출을 쓰고 있지 않나요', '전용 85㎡ 이하']) {
      expect(at(27)!.ask.where((a) => a.contains(t)), hasLength(1), reason: t);
    }
    expect(at(27)!.ask.where((a) => a.contains('병역')), isEmpty);
    // 35~39세는 병역 기간만큼 늘어나는 사람만 되므로 묻고, 40세부터는 뺌
    expect([for (final age in [34, 35, 39, 40]) at(age)?.ask.where((a) => a.contains('병역 기간만큼')).length], [0, 1, 1, null]);
    expect(at(35)!.yes.where((a) => a.contains('나이')), isEmpty);
    // 예외적인 경우 때문에 "몇 가지 더"의 질문이 늘지는 않음
    List<String> asked(int who) => [for (final q in (appState(catalog, today: today).state..answers = examples[who].$2()..apply()).moreQuestions) q.key];
    expect([asked(0).contains('head'), asked(1).contains('head'), asked(2).contains('head')], [true, false, false]);
  });

  testWidgets('B6 이자 지원은 신규가 끝났어도 연장 신청과 전화번호를 알려 준다', (t) async {
    final (:state, opened: _) = appState(catalog, today: today);
    state..answers = examples[0].$2()..apply();
    await open(t, state, const ItemPage('a1'));
    expect(wordHas('연장 신청은 만료 예정일 45~30일 전'), findsOneWidget);
    expect(word('전화 061-286-2833'), findsOneWidget);
  });

  testWidgets('광주에 오래 산 사람도 고를 칸이 있고, 안 고른 것과 결과가 같다', (t) async {
    final (:state, opened: _) = appState(catalog, today: today);
    Answers person([String? since]) => Answers(age: 28, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'none', Q.now: 'seek', Q.since: ?since});
    state.answers = person();
    await open(t, state, const SetupPage(SetupStep.live));
    await tapOn(t, word('아니요, 계속 살고 있어요'));
    expect((state.answers[Q.since], state.answers.stage), ('no', null));
    expect(SetupStep.live.value(state.answers), '광주에 살아요');
    await tapOn(t, word('한 달 안에 했어요')); // 하나만 고름
    expect((state.answers[Q.since], state.answers.stage), ('2', 2));
    List<String> ids(Answers a) => [for (final x in Result(a, catalog, today).supports) '${x.id} ${x.verdict.name} ${x.ask}'];
    expect(ids(person('no')), ids(person()));
    expect(tagsOf(person('no')), tagsOf(person()));
  });

  testWidgets('D4 확인할 것에 적힌 번호도 누르면 전화가 걸린다', (t) async {
    final (:state, opened: _) = appState(catalog, today: today);
    state..answers = Answers(age: 28, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: '서구', Q.job: 'none', Q.now: 'seek'})..apply();
    await open(t, state, const ItemPage('a8'));
    expect(word('전화 062-360-4797'), findsOneWidget);
    // 상담소는 북구에 사는 사람에게도 번호가 나옴
    state..answers = examples[1].$2()..apply();
    await open(t, state, const ItemPage('a3'));
    expect(word('전화 062-410-6253'), findsOneWidget);
  });

  testWidgets('D5 노인복지 타일의 숫자가 전부가 아니면 모두 몇 건인지 적는다', (t) async {
    final (:state, opened: _) = appState(catalog, today: today);
    setScreen(t, const Size(390, 844));
    state..answers = examples[2].$2()..apply();
    await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const MainPage())));
    await t.pumpAndSettle();
    expect(find.descendant(of: tile('senior'), matching: word('모두 29건')), findsOneWidget);
    expect(find.descendant(of: tile('job'), matching: wordHas('모두')), findsNothing);
  });

  test('C8 화면의 글은 14px보다 작게 적지 않는다', () {
    final small = RegExp(r'\bts\((\d+(?:\.\d+)?)');
    for (final f in Directory('lib/ui').listSync(recursive: true).whereType<File>()) {
      for (final m in small.allMatches(f.readAsStringSync())) {
        expect(double.parse(m[1]!), greaterThanOrEqualTo(14), reason: '${f.path} ${m[0]}');
      }
    }
  });

  test('C12 "규칙", "점검"처럼 검사받는 느낌의 말을 쓰지 않는다', () {
    for (final f in Directory('lib').listSync(recursive: true).whereType<File>()) {
      for (final (i, line) in f.readAsLinesSync().indexed) {
        final code = line.split('//').first;
        for (final m in RegExp(r"'([^']*(?:점검|규칙)[^']*)'").allMatches(code)) {
          fail('${f.path}:${i + 1} ${m[1]}');
        }
      }
    }
  });

  test('줄바꿈: 단위와 괄호가 따로 떨어지지 않는다', () {
    const j = '\u2060', stay = '\u00a0'; // 줄바꿈 없는 빈칸. 브라우저는 빈칸 뒤에 이음표를 넣어도 줄을 바꿨음
    expect(keepWords('연 150만 원'), contains('만$stay원'));
    expect(keepWords('3개월 안'), contains('월$stay안'));
    expect(keepWords('끝나는 지원 1건'), contains('원${stay}1'));
    expect(keepWords('모르면 1월 2일에'), contains('월${stay}2'));
    expect(keepWords('3개월 안내'), isNot(contains(stay)));
    expect(keepWords('은행(재무'), '은$j행($j재$j무'); // 괄호 앞에서는 나눌 수 있음
  });

  testWidgets('곧 끝나는 지원은 언제 끝나는지와 함께 먼저 끝나는 것부터, 마감된 지원은 곧 다시 열릴 것부터 나온다', (t) async {
    double y(String text) => t.getTopLeft(wordHas(text).first).dy;
    final (:state, opened: _) = appState(catalog, today: today);
    state..answers = examples[1].$2()..apply();
    await open(t, state, const EndingPage());
    expect(wordHas('끝나요').evaluate().length + wordHas('마지막이에요').evaluate().length, state.result!.ending.length);
    expect(y('전월세 안심거래 상담소'), lessThan(y('소상공인 경영안정 바우처'))); // 오늘, 내일
    state..answers = examples[0].$2()..apply();
    await open(t, state, const FieldPage('closed'));
    expect(y('청년13(일+삶)통장'), lessThan(y('청년월세 지원'))); // 1월 8일, 3월 30일
    expect(wordHas('1/8~1/18'), findsOneWidget);
  });

  testWidgets('다 고르기 전에는 아래 버튼이 옅고, 다 고르면 갈색이 된다. 옅을 때 눌러도 무엇이 남았는지 알려준다', (t) async {
    final (:state, opened: _) = appState(catalog, today: today);
    await open(t, state, const SetupPage(SetupStep.sex));
    bool waiting() => t.widget<BigButton>(find.byType(BigButton)).waiting;
    expect(waiting(), isTrue);
    await t.tap(find.byType(BigButton));
    await t.pumpAndSettle();
    expect(wordHas('아직 안 고른 항목: 성별'), findsOneWidget);
    await t.tap(word('비공개'));
    await t.pumpAndSettle();
    expect(waiting(), isFalse);
  });

  for (final size in const [Size(360, 780), Size(390, 844), Size(412, 915)]) {
    testWidgets('타일의 앞면과 설명이 깨알 글씨로 줄지 않는다: ${size.width.round()}', (t) async {
      double smallest() => [
            for (final e in find.byType(ShrinkToFit).evaluate())
              if (e.renderObject case final RenderProxyBox box) box.child!.getTransformTo(box).entry(0, 0),
          ].fold(1.0, (a, b) => a < b ? a : b);
      for (final (name, make) in examples) {
        final (:state, opened: _) = appState(catalog, today: today);
        state
          ..answers = make()
          ..swiped = true
          ..apply();
        setScreen(t, size);
        await t.pumpWidget(AppScope(key: UniqueKey(), state: state, child: MaterialApp(theme: appTheme(), home: const MainPage())));
        await t.pumpAndSettle();
        expect(smallest(), greaterThan(.88), reason: '$name 앞면');
        for (final key in ['today', ...supportFields]) {
          if (tile(key).evaluate().isEmpty) continue;
          await t.ensureVisible(tile(key));
          await t.tap(tile(key));
          await t.pumpAndSettle();
          if (find.byType(MainPage).evaluate().isEmpty) {
            await t.tap(wordHas('뒤로').first);
            await t.pumpAndSettle();
            continue;
          }
          expect(smallest(), greaterThan(.88), reason: '$name $key 설명');
        }
      }
    });
  }

  test('자료의 날짜를 읽기 쉽게 바꾸고, 전화번호와 자료 버전은 그대로 둔다', () {
    expect(plainDates('2026-11-13부터 접수. LH청약플러스'), '2026년 11월 13일부터 접수. LH청약플러스');
    expect(plainDates('2027-01-04~04-30, 07-01~10-31'), '2027년 1월 4일~4월 30일, 7월 1일~10월 31일');
    for (final same in ['062-410-6253', '2026-12-30.11', '1/8~1/18', '1670-5724', '10-20만 원']) {
      expect(plainDates(same), same);
    }
    expect(plainDates('2026-02-01부터. 전화 062-410-6253'), '2026년 2월 1일부터. 전화 062-410-6253');
  });

  test('같은 날 올린 새 소식은 하루로 모으고, 지원마다 한 번만 나온다', () {
    final days = newsByDay(catalog.news);
    expect({for (final n in days) n.date}.length, days.length);
    expect({for (final n in days) ...n.changed.keys}, {for (final n in catalog.news) ...n.changed.keys}.difference({for (final n in days) ...n.added}));
  });
}
