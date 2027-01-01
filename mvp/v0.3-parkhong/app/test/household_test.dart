// 부모님과 따로 사는지, 가족 수와 월 소득: 누구에게 묻는지, 기준 중위소득으로 맞게 판정하는지.
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/data_check.dart';
import 'package:gwangcle/domain/household.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/domain/support.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/field_page.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/setup/summary_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

void main() {
  late Catalog catalog;
  final today = DateTime(2026, 12, 30);
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  Answers person(String gu, {int age = 28, String job = 'work', Map<String, String> more = const {}, List<String> family = const []}) => Answers(
        age: age,
        noFamily: family.isEmpty,
        family: family,
        pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: gu, Q.job: job == 'work' ? 'work' : 'none', if (job != 'work') Q.now: job, Q.workSame: 'yes', Q.company: 'sme', Q.income: '0-3600', ...more},
      );
  Support of(Answers a, String id, [DateTime? day]) => Result(a, catalog, day ?? today).find(id);

  group('기준 중위소득', () {
    test('보건복지부 발표 금액. 해가 바뀌면 새 금액을 쓴다', () {
      expect(medianFor(catalog, DateTime(2026, 12, 31)), [2564238, 4199292, 5359036, 6494738, 7556719, 8555952, 9515150]);
      expect(medianFor(catalog, DateTime(2027, 1, 1)), [2736042, 4480645, 5718091, 6929885, 8063019, 9129201, 10152665]);
      expect(medianFor(catalog, DateTime(2030, 1, 1)).first, 2736042); // 새 금액이 없으면 가장 최근 것
      // 2027년은 모든 가구가 6.7% 올랐음
      for (var i = 0; i < 7; i++) {
        expect(catalog.median[2027]![i], closeTo(catalog.median[2026]![i] * 1.067, 1));
      }
    });

    test('가족 수마다 남은 지원의 기준으로 칸을 나눈다', () {
      final bands = incomeBands(medianFor(catalog, today), 1, [50, 60, 150, 200]);
      expect([for (final (_, t) in bands) t], ['128만 원 이하', '153만 원 이하', '384만 원 이하', '512만 원 이하', '512만 원 넘음', '모름']);
      expect(incomeBands(medianFor(catalog, today), 4, [150]).first, (':9740000', '974만 원 이하'));
      expect(incomeText('1530000:3840000'), '월 384만 원 이하');
      expect(incomeText('5120000:'), '월 512만 원 넘음');
      expect(incomeText('unknown'), isNull);
    });
  });

  group('판정', () {
    Map<String, String> money(String band, {String people = '1'}) => {Q.people: people, Q.monthly: band};

    test('중위소득 150%: 안이면 맞는 조건, 넘으면 어려움, 모르면 확인할 것', () {
      final ok = of(person('북구', more: money('1530000:3840000')), 'a18');
      expect(ok.yes, contains('가구 소득이 중위소득 150% 이하로 보입니다.'));
      expect(ok.ask, isNot(contains('가구 소득이 중위소득 150% 이하인가요?')));
      expect(of(person('북구', more: money('3840000:5120000')), 'a18').hard, '가구 소득이 중위소득 150%를 넘어 보여요.');
      for (final a in [person('북구'), person('북구', more: money('unknown')), person('북구', more: {Q.people: '1'})]) {
        final x = of(a, 'a18');
        expect((x.hard, x.ask.contains('가구 소득이 중위소득 150% 이하인가요?')), ('', true));
      }
    });

    test('재산과 공제까지 셈하는 지원은 넘어 보여도 어려움이라고 하지 않는다', () {
      for (final id in ['a5', 'a14']) {
        final x = of(person('북구', more: money('5120000:')), id);
        expect(x.hard, isEmpty, reason: id);
        expect(x.ask.join(), contains('넘어 보입니다. 공고의 계산법으로는 다를 수 있으니 확인하세요.'), reason: id);
      }
    });

    test('6명 이상은 가족이 더 많을 수 있어 넘는다고 하지 않는다', () {
      expect(of(person('북구', more: money('17110000:', people: '6')), 'a18').hard, isEmpty);
      expect(of(person('북구', more: money(':12830000', people: '6')), 'a18').yes.join(), contains('150% 이하로 보입니다'));
    });

    test('해가 바뀌어 기준이 오르면 예전 칸으로는 단정하지 않는다', () {
      final a = person('북구', more: money('3840000:5120000')); // 2026년에 1인 150%를 넘던 칸
      expect(of(a, 'a18').hard, isNotEmpty);
      expect(of(a, 'a18', DateTime(2027, 1, 4)).hard, isEmpty); // 2027년 기준은 410만 원
      expect(of(a, 'a18', DateTime(2027, 1, 4)).ask, contains('가구 소득이 중위소득 150% 이하인가요?'));
    });

    test('아이돌봄서비스 250%', () {
      Answers parent(Map<String, String> more) => examples[1].$2()..pick.addAll(more);
      expect(of(parent(money(':13390000', people: '3')), 'b8').yes, contains('가구 소득이 중위소득 250% 이하로 보입니다.'));
      expect(of(parent(money('13390000:', people: '3')), 'b8').ask.join(), contains('이용료를 모두 내야 할 수 있으니'));
      expect(of(parent(const {}), 'b8').ask, contains('가구 소득이 중위소득 250% 이하인가요?'));
    });

    test('부모님과 따로 사는지: 5번과 30번', () {
      expect(of(person('북구', more: {Q.apart: 'yes'}), 'a5').ask, isNot(contains('부모와 따로 살고 있나요?')));
      expect(of(person('북구', more: {Q.apart: 'no'}), 'a5').hard, '부모님과 따로 살아야 해요.');
      expect(of(person('북구'), 'a5').ask, contains('부모와 따로 살고 있나요?'));
      // 30번은 글 하나에 조건이 둘이라, 답한 것만 지우고 남은 것을 적음
      expect(of(person('광산구', more: {Q.apart: 'yes'}), 'a30').ask, contains('주 28시간 이상 일하나요?'));
      final both = Result(person('광산구', more: {Q.apart: 'yes'}), catalog, today, more: {'hours': {'28:'}}).find('a30').ask;
      expect(both.where((t) => t.contains('28시간') || t.contains('따로')), isEmpty);
    });

    test('부모님을 모신다고 골랐으면 다시 묻지 않고 그 답을 쓴다', () {
      Answers with_(String same) => person('북구', family: ['parent'], more: {Q.parentSame: same, Q.parentGu: '남구'})..parentAge = 70;
      expect(householdNeed(Result(with_('yes'), catalog, today)).apart, isFalse);
      expect(of(with_('yes'), 'a5').hard, '부모님과 따로 살아야 해요.');
      expect(of(with_('no'), 'a5').yes, contains('부모님과 따로 삽니다.'));
    });
  });

  test('필요한 사람에게만 묻는다', () {
    HouseholdNeed need(Answers a) => householdNeed(Result(a, catalog, today));
    expect(need(examples[0].$2()), isA<HouseholdNeed>().having((n) => n.apart, 'apart', true).having((n) => n.percents, 'percents', [50, 60, 150, 200]));
    expect(need(person('북구', age: 45)).percents, isEmpty);
    expect(need(person('북구', age: 45)).apart, isFalse);
  });

  test('자료 검사와 새 소식', () {
    final base = {'format': 1, 'version': '2026-12-30', 'checkedAt': '2026-12-28', 'news': const [], 'youth': catalog.youth, 'senior': catalog.senior};
    Json guide(Object? median) => {'todos': catalog.todos, 'events': const [], 'median': ?median};
    expect(checkUpdate({...base, 'guide': guide(null)}), isEmpty); // 예전 자료에는 없음
    expect(checkUpdate({...base, 'guide': guide({'2028': [2700000, 1, 2]})}).join(), contains('median'));
    // 기준 숫자가 바뀔 때만 조건이 바뀌었다고 알림
    Changes change(int id, List<Json> Function(List<Json>) edit) => compareData(
          youth: [for (final s in catalog.youth) s['id'] == id ? {...s, 'more': edit((s['more'] as List).cast())} : s],
          senior: catalog.senior,
          oldYouth: catalog.youth,
          oldSenior: catalog.senior,
        );
    expect(change(13, (m) => [m[0], {...m[1], 'max': 3283250}, m[2]]).changed, {'a13': ['조건']});
    expect(change(30, (m) => [m[1]]).changed, isEmpty);
    expect(change(16, (m) => [...m, {'q': 'apart', 'done': ''}]).changed, isEmpty);
  });

  group('화면', () {
    testWidgets('가족 다음에 나오고, 고르거나 건너뛸 수 있다', (t) async {
      setScreen(t, const Size(390, 844));
      final state = appState(catalog).state..answers = (examples[0].$2()..pick.remove(Q.rent));
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SetupPage(SetupStep.family))));
      await t.pumpAndSettle();
      await tapOn(t, word('다음'));
      expect(word('함께 사는 가족을\n알려 주세요'), findsOneWidget);
      expect(word('건너뛰기'), findsOneWidget);
      expect(word('모두 합친 한 달 소득'), findsNothing); // 가족 수를 고른 다음에
      await tapOn(t, word('따로 살아요'));
      await tapOn(t, word('나 혼자'));
      expect(word('모두 합친 한 달 소득'), findsOneWidget);
      await tapOn(t, word('384만 원 이하'));
      expect((state.answers[Q.apart], state.answers[Q.people], state.answers[Q.monthly]), ('yes', '1', '1530000:3840000'));
      // 가족 수를 바꾸면 소득 칸이 달라지므로 다시 고름
      await tapOn(t, word('2명'));
      expect(state.answers[Q.monthly], isNull);
      expect(word('629만 원 이하'), findsOneWidget);
      // 다시 누르면 풀림
      await tapOn(t, word('2명'));
      expect(state.answers[Q.people], isNull);
      expect(word('모두 합친 한 달 소득'), findsNothing);
      await tapOn(t, word('다음'));
      await tapOn(t, word('건너뛰기')); // 더 고르기
      expect(word('이 순서로\n보여드릴게요'), findsOneWidget);
    });

    testWidgets('필요 없는 사람에게는 묻지 않는다', (t) async {
      setScreen(t, const Size(390, 844));
      final state = appState(catalog).state..answers = person('북구', age: 45);
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SetupPage(SetupStep.family))));
      await t.pumpAndSettle();
      await tapOn(t, word('다음'));
      expect(word('더 찾아볼\n혜택이 있어요?'), findsOneWidget);
    });

    testWidgets('내 조건에서 보고 고칠 수 있고, 어려운 지원은 마감된 지원 위에 모인다', (t) async {
      setScreen(t, const Size(390, 1600));
      final open = Catalog(youth: [for (final s in catalog.youth) s['id'] == 18 ? {...s, 'state': 'open', 'field': 'job'} : s], senior: catalog.senior, todos: catalog.todos, events: catalog.events, median: catalog.median);
      final state = appState(open).state
        ..answers = person('북구', more: {Q.apart: 'yes', Q.people: '1', Q.monthly: '3840000:5120000'})
        ..apply();
      expect(state.result!.now.map((x) => x.id), isNot(contains('a18')));
      expect(state.result!.hard.single.id, 'a18');
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SummaryPage())));
      await t.pumpAndSettle();
      expect(word('부모님과 따로, 나 혼자, 월 512만 원 이하'), findsOneWidget);
      await tapOn(t, word('사는 가족'));
      await tapOn(t, word('384만 원 이하'));
      await tapOn(t, word('이렇게 바꾸기'));
      expect(state.result!.now.map((x) => x.id), contains('a18'));
      state
        ..answers[Q.monthly] = '5120000:'
        ..apply();
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const FieldPage('closed'))));
      await t.pumpAndSettle();
      expect(word('답한 내용으로는 어려워 보여요'), findsOneWidget);
    });
  });
}
