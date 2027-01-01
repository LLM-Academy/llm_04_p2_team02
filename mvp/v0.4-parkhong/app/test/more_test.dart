// "몇 가지 더" 팝업: 무엇을 묻는지, 답으로 맞음과 어려움을 가리는지, 저장하거나 보내지 않는지.
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/daily.dart';
import 'package:gwangcle/domain/data_check.dart';
import 'package:gwangcle/domain/more.dart';
import 'package:gwangcle/domain/review.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/more/more_popup.dart';
import 'package:gwangcle/ui/review/review_page.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

Answers worker(String gu, {int age = 28}) =>
    Answers(age: age, noFamily: true, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: gu, Q.job: 'work', Q.workSame: 'yes', Q.company: 'sme', Q.income: '0-3600'});

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });

  AppState of(Answers a, {MoreAnswers more = const {}, DateTime? today}) => appState(catalog, today: today).state
    ..answers = a
    ..more = more
    ..apply();

  /// 지원 하나의 결과와 이유.
  (MoreKind, String) result(Answers a, String id, MoreAnswers more) {
    final r = of(a, more: more).moreResults.firstWhere((r) => r.item.id == id);
    return (r.kind, r.reason);
  }

  group('질문', () {
    List<String> keys(Answers a) => [for (final q in of(a).moreQuestions) q.key];

    test('그 사람에게 남은 지원에 필요한 것만 묻는다', () {
      expect(keys(examples[0].$2()), ['deposit', 'head', 'tenure', 'wage', 'regular', 'size', 'kosaf', 'history']); // 지수: 직장인, 북구
      expect(keys(examples[1].$2()), ['deposit', 'kosaf']); // 유진: 가게
      expect(keys(examples[2].$2()), ['deposit', 'kosaf', 'history']); // 현우: 구직 중
      expect(keys(worker('남구')), containsAll(['hours', 'lived'])); // 27번은 남구
      expect(keys(worker('광산구')), allOf(contains('hours'), isNot(contains('lived')))); // 30번은 광산구
      expect(keys(worker('북구')), isNot(contains('hours')));
    });

    test('기준이 다르면 칸을 나누고, 여러 이력을 고를 수 있다', () {
      MoreQuestion q(Answers a, String key) => of(a).moreQuestions.firstWhere((q) => q.key == key);
      List<String> labels(MoreQuestion q) => [for (final (_, l) in q.options) l];
      expect(labels(q(worker('북구'), 'deposit')), ['2억 5천만 원 이하', '2억 5천만 원 넘고 3억 원 이하', '3억 원 넘음', '잘 모르겠어요']);
      expect(labels(q(worker('남구'), 'tenure')), ['3개월 안 됨', '3개월 이상 6개월 안 됨', '6개월 이상', '잘 모르겠어요']);
      expect(labels(q(worker('북구'), 'wage')), ['92만 556원보다 적음', '92만 556원 이상 307만 7,086원 이하', '307만 7,086원 넘음', '잘 모르겠어요']);
      expect(q(worker('남구'), 'lived').title, '2026년 2월 1일 전부터 남구에 살았나요?');
      final past = q(examples[2].$2(), 'history');
      expect(past.many, isTrue);
      expect(labels(past), containsAll(['국민취업지원제도 (참여 중이거나 끝난 지 6개월 안 됨)', '국민취업지원제도 (끝난 지 6개월 지남)']));
      expect(labels(q(worker('북구'), 'history')), contains('국민취업지원제도')); // 13번만 물을 때는 한 칸
    });
  });

  group('판정', () {
    final seek = examples[2].$2();

    test('보증금: 1번 2억 5천만 원, 2번 3억 원', () {
      final a = worker('북구');
      expect(result(a, 'a1', {'deposit': {':25000'}}).$1, MoreKind.ok);
      expect(result(a, 'a1', {'deposit': {'25000:30000'}}), (MoreKind.hard, '보증금이 2억 5천만 원을 넘어요.'));
      expect(result(a, 'a2', {'deposit': {'25000:30000'}, 'head': {'yes'}}).$1, MoreKind.ok);
      expect(result(a, 'a2', {'deposit': {'30000:'}, 'head': {'yes'}}), (MoreKind.hard, '보증금이 3억 원을 넘어요.'));
      expect(result(a, 'a2', {'deposit': {':25000'}, 'head': {'no'}}), (MoreKind.hard, '세대주이거나 세대주가 될 예정이어야 해요.'));
    });

    test('6번 보증료 지원: 보증금 3억 원', () {
      final a = worker('북구');
      expect([for (final v in [':25000', '25000:30000']) result(a, 'a6', {'deposit': {v}}).$1], everyElement(MoreKind.ok));
      expect(result(a, 'a6', {'deposit': {'30000:'}}), (MoreKind.hard, '보증금이 3억 원을 넘어요.'));
    });

    test('기준을 확인하지 못한 조건은 맞다고도 어렵다고도 하지 않는다', () {
      const unsure = '광주의 기준을 확인하지 못했어요. 담당 기관에 물어보세요.';
      final data = Catalog(
        youth: [for (final s in catalog.youth) s['id'] == 6 ? {...s, 'more': [{...(s['more'] as List).single as Json, 'unsure': unsure}]} : s],
        senior: catalog.senior,
        todos: catalog.todos,
        events: catalog.events,
      );
      for (final v in [':25000', '30000:']) {
        final s = appState(data).state..answers = worker('북구')..apply()..answerMore({'deposit': {v}});
        expect(s.result!.find('a6').hard, isEmpty);
        expect(s.result!.find('a6').ask, contains('보증금이 3억 원 이하인가요?'));
      }
    });

    test('13번: 3개월, 월급, 참여 이력', () {
      MoreAnswers answers({String tenure = '3:', String wage = '920556:3077086', Set<String> had = const {moreNone}}) => {'tenure': {tenure}, 'wage': {wage}, 'history': had};
      final a = worker('북구');
      expect(result(a, 'a13', answers()).$1, MoreKind.ok);
      expect(result(a, 'a13', answers(tenure: ':3')), (MoreKind.hard, '지금 회사에 3개월 이상 다녀야 해요.'));
      expect(result(a, 'a13', answers(wage: ':920556')), (MoreKind.hard, '월급이 92만 556원보다 적어요.'));
      expect(result(a, 'a13', answers(wage: '3077086:')), (MoreKind.hard, '월급이 307만 7,086원을 넘어요.'));
      for (final had in ['emergency', 'asset', 'workexp', 'kua+kuaOld']) {
        expect(result(a, 'a13', answers(had: {had})).$1, MoreKind.hard, reason: had);
      }
      expect(result(a, 'a13', answers(had: {'emergency', 'workexp'})), (MoreKind.hard, '비상금통장 이력이 있어서 어려워요.'));
      expect(result(a, 'a13', answers(had: {moreUnknown})), (MoreKind.check, '아직 모르는 것이 있어요: 참여 이력'));
    });

    test('16번 학자금 대출, 18번 정규직이면서 5명 이상', () {
      final a = worker('북구');
      expect([for (final v in ['yes', 'no', moreUnknown]) result(a, 'a16', {'kosaf': {v}}).$1], [MoreKind.ok, MoreKind.hard, MoreKind.check]);
      expect(result(a, 'a18', {'regular': {'yes'}, 'size': {'5:'}}).$1, MoreKind.ok);
      expect(result(a, 'a18', {'regular': {'no'}, 'size': {'5:'}}), (MoreKind.hard, '정규직이어야 해요.'));
      expect(result(a, 'a18', {'regular': {'yes'}, 'size': {':5'}}), (MoreKind.hard, '직원이 5명 이상인 회사여야 해요.'));
      // 둘 중 하나만 알면 확인할 것이 남아 있음
      expect(of(a, more: {'regular': {'yes'}}).result!.find('a18').ask, contains('5인 이상 광주 중소기업의 정규직인가요?'));
    });

    test('24번과 25번의 참여 이력. 국민취업지원제도는 끝난 지 6개월이 지나면 괜찮다', () {
      (MoreKind, MoreKind) both(Set<String> had) => (result(seek, 'a24', {'history': had}).$1, result(seek, 'a25', {'history': had}).$1);
      expect(both({moreNone}), (MoreKind.ok, MoreKind.ok));
      expect(both({'workexp'}), (MoreKind.hard, MoreKind.hard));
      for (final had in ['pass13', 'seekpay', 'kua', 'dole']) {
        expect(both({had}), (MoreKind.hard, MoreKind.ok), reason: had);
      }
      expect(both({'kuaOld'}), (MoreKind.ok, MoreKind.ok));
    });

    test('27번 남구 거주·6개월·40시간, 30번 28시간', () {
      MoreAnswers answers({String lived = 'yes', String tenure = '6:', String hours = '40:'}) => {'lived': {lived}, 'tenure': {tenure}, 'hours': {hours}};
      final a = worker('남구');
      expect(result(a, 'a27', answers()).$1, MoreKind.ok);
      expect(result(a, 'a27', answers(lived: 'no')), (MoreKind.hard, '2026년 2월 1일 전부터 남구에 살았어야 해요.'));
      expect(result(a, 'a27', answers(tenure: '3:6')), (MoreKind.hard, '지금 회사에 6개월 이상 다녀야 해요.'));
      expect(result(a, 'a27', answers(hours: ':40')), (MoreKind.hard, '일주일에 40시간 이상 일해야 해요.'));
      final b = worker('광산구');
      expect(result(b, 'a30', {'hours': {':28'}}), (MoreKind.hard, '일주일에 28시간 이상 일해야 해요.'));
      expect(of(b, more: {'hours': {'28:'}}).result!.find('a30').ask, contains('부모와 따로 사나요?')); // 묻지 않은 것은 남김
    });

    test('답하지 않으면 아무것도 바뀌지 않는다', () {
      for (final (_, make) in examples) {
        final plain = of(make());
        expect(plain.moreResults, isEmpty);
        expect(plain.result!.supports.every((x) => x.hard.isEmpty), isTrue);
      }
    });
  });

  group('건수와 추천', () {
    /// 13번이 다시 열린 1월의 자료.
    Catalog opened() => Catalog(youth: [for (final s in catalog.youth) s['id'] == 13 ? {...s, 'state': 'open', 'field': 'money'} : s], senior: catalog.senior, todos: catalog.todos, events: catalog.events);

    test('어려움으로 나온 지원은 지금 살펴볼 지원, 대출, 먼저 볼 지원, 오늘의 추천에서 뺀다', () {
      final a = worker('북구'), hard = <String, Set<String>>{'tenure': {':3'}, 'deposit': {'30000:'}, 'head': {'yes'}};
      final s = appState(opened()).state..answers = a..apply();
      final before = s.result!.now.length;
      expect(s.result!.now.map((x) => x.id), contains('a13'));
      expect(s.result!.loansOf('home').map((x) => x.id), contains('a2'));
      s.answerMore(hard);
      expect(s.result!.now.length, before - 2); // 13번과 6번
      expect(s.result!.now.map((x) => x.id), isNot(anyOf(contains('a13'), contains('a6'))));
      expect(s.result!.loansOf('home').map((x) => x.id), isNot(contains('a2')));
      expect(pickFirst(s.result!, count: 50).map((p) => p.item.id), isNot(contains('a13')));
      expect(s.result!.findOrNull('a13')!.hard, isNotEmpty); // 결과 화면과 상세 화면에서는 볼 수 있음
    });

    test('곧 열릴 지원을 알릴 때도 어려운 것은 뺀다', () {
      final a = worker('북구'), jan = DateTime(2027, 1, 8);
      bool asks13(MoreAnswers more) => [for (var d = 1; d < 12; d++) messageOn(DateTime(2027, 1, d), a, catalog, const {}, AlarmWhen.daily, more: more)?.body ?? ''].any((b) => b.contains('청년13'));
      expect(asks13(const {}), isTrue);
      expect(asks13({'tenure': {':3'}}), isFalse);
      expect(of(a, today: jan, more: {'tenure': {':3'}}).todayPick?.item.id, isNot('a13'));
    });

    test('답은 저장하지 않고 AI에게도 보내지 않는다', () async {
      final store = MemoryStore();
      Json? sent;
      final s = appState(opened(), store: store, askAi: (body) async {
        sent = body;
        return null;
      }).state
        ..answers = worker('북구')
        ..apply();
      final plain = aiRequest(s.result!);
      s.answerMore({'tenure': {':3'}, 'wage': {':920556'}, 'history': {'dole'}});
      expect(store.text, isNot(contains('tenure')));
      expect(store.text, isNot(contains('dole')));
      await s.reviewWithAi();
      expect(sent.toString(), plain.toString());
      // 껐다 켜면 비어 있고, 조건은 그대로
      final again = appState(opened(), store: store).state;
      expect(again.more, isEmpty);
      expect(again.result!.now.map((x) => x.id), contains('a13'));
    });

    test('자료 검사: 기준과 질문이 어긋나면 찾아 준다', () {
      Json change(int id, Json by) => {...catalog.youth.firstWhere((s) => s['id'] == id), ...by};
      List<String> check(Json s) => checkData(youth: [for (final o in catalog.youth) o['id'] == s['id'] ? s : o], senior: catalog.senior);
      expect(check(change(1, {})), isEmpty);
      expect(check(change(1, {'ask': ['보증금이 3억 원 이하인가요?']})).join(), contains('ask를 고쳤으면 함께 고치세요'));
      expect(check(change(1, {'more': [{'q': 'deposit', 'done': '보증금이 2억 5천만 원 이하인가요?'}]})).join(), contains('min이나 max'));
      expect(check(change(25, {'more': [{'q': 'history', 'bar': ['모름'], 'done': '예전에 참여한 적이 없나요?'}]})).join(), contains('아는 이력 이름만'));
    });
  });

  group('팝업', () {
    Future<void> choose(WidgetTester t, String text) async {
      await tapOn(t, word(text));
      await t.pump(MorePopup.pause);
      await t.pumpAndSettle();
    }

    testWidgets('추천 순서 다음에 나오고, 나중에 하면 점검으로 넘어간다', (t) async {
      setScreen(t, const Size(390, 844));
      final state = of(examples[0].$2());
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SetupPage(SetupStep.priority))));
      await t.pumpAndSettle();
      await tapOn(t, word('추천 혜택 보기'));
      expect(word('8개만 답하면 혜택을\n더 잘 찾아드려요'), findsOneWidget);
      // 화면 아래에서 올라온 창: 아래와 양옆에 붙고, 위로는 뒤의 화면이 보임
      final sheet = t.getRect(find.byType(BottomSheet));
      expect((sheet.left, sheet.right, sheet.bottom), (0, 390, 844));
      expect(sheet.top, greaterThan(200));
      await t.tapAt(const Offset(195, 60)); // 바깥을 눌러도 닫히지 않음
      await t.pumpAndSettle();
      expect(find.byType(MorePopup), findsOneWidget);
      expect(wordHas('저장하거나 보내지 않아요'), findsOneWidget);
      expect(find.byType(ReviewPage), findsNothing);
      await tapOn(t, word('나중에 할게요'));
      expect(find.byType(ReviewPage), findsOneWidget);
      // 돌아가서 다시 눌러도 또 묻지 않음
      await t.binding.handlePopRoute();
      await t.pumpAndSettle();
      await tapOn(t, word('추천 혜택 보기'));
      expect(find.byType(ReviewPage), findsOneWidget);
    });

    testWidgets('하나씩 답하면 0.5초 뒤에 넘어가고, 결과와 메인화면에 나온다', (t) async {
      setScreen(t, const Size(390, 844));
      final state = of(examples[2].$2());
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const MainPage())));
      await t.pumpAndSettle();
      expect(word('3개만 답하면 더 잘 찾아드려요'), findsOneWidget);
      await tapOn(t, find.byType(MoreBar));
      await tapOn(t, word('이어서 답하기'));
      expect(word('1 / 3'), findsOneWidget);

      await t.tap(word('3억 원 넘음'));
      await t.pump(const Duration(milliseconds: 400));
      expect(word('1 / 3'), findsOneWidget); // 아직 그대로
      await t.pump(const Duration(milliseconds: 150));
      await t.pumpAndSettle();
      expect(word('2 / 3'), findsOneWidget);
      await tapOn(t, word('이전'));
      expect(word('1 / 3'), findsOneWidget);
      await choose(t, '2억 5천만 원 이하'); // 고쳐 답하기
      await choose(t, '아니요');

      // 이력은 여러 개. "없어요"를 고르면 나머지가 풀림
      expect(word('3 / 3'), findsOneWidget);
      await tapOn(t, word('해당하는 것이 없어요'));
      await tapOn(t, word('일경험드림'));
      await tapOn(t, word('실업급여 (지금 받는 중)'));
      expect(state.more, isEmpty); // 끝까지 답해야 반영
      await tapOn(t, word('다음'));
      expect(state.more['history'], {'workexp', 'dole'});
      expect(state.more['deposit'], {':25000'});

      expect(word('최종 자격은 담당 기관이 정해요.'), findsOneWidget);
      expect(word('어려움'), findsNWidgets(3)); // 16, 24, 25번
      expect(word('맞음'), findsNWidgets(2)); // 1번, 6번
      expect(word('일경험드림 이력이 있어서 어려워요.'), findsNWidgets(2));
      expect(word('접수가 끝났어요.'), findsNWidgets(4));
      await tapOn(t, word('메인화면 보기'));
      expect(word('맞음 2 · 어려움 3'), findsOneWidget);
      // 다시 열면 결과부터
      await tapOn(t, find.byType(MoreBar));
      expect(word('답한 내용으로 본 결과'), findsOneWidget);
      await tapOn(t, word('다시 답하기'));
      expect(word('1 / 3'), findsOneWidget);
    });

    testWidgets('그만두면 답을 버리고, 뒤로 가기는 앞 질문으로 간다', (t) async {
      setScreen(t, const Size(390, 844));
      final state = of(examples[1].$2());
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const MainPage())));
      await t.pumpAndSettle();
      await tapOn(t, find.byType(MoreBar));
      await tapOn(t, word('이어서 답하기'));
      await choose(t, '3억 원 넘음');
      expect(word('2 / 2'), findsOneWidget);
      await t.binding.handlePopRoute();
      await t.pumpAndSettle();
      expect(word('1 / 2'), findsOneWidget);
      await t.tap(word('2억 5천만 원 이하'));
      await t.pump(const Duration(milliseconds: 100));
      await tapOn(t, word('그만하기')); // 넘어가기 전에 그만둬도 오류가 없음
      await t.pump(const Duration(seconds: 1));
      expect(t.takeException(), isNull);
      expect(find.byType(MorePopup), findsNothing);
      expect(state.more, isEmpty);
    });
  });
}
