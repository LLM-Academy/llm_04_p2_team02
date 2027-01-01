// "더 찾아볼 혜택이 있어요?": 고른 묶음만 더하는지, 확인이 필요하다고 하는지, 저장하거나 드러내지 않는지.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/daily.dart';
import 'package:gwangcle/domain/data_check.dart';
import 'package:gwangcle/domain/extra_rules.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/review.dart';
import 'package:gwangcle/domain/steps.dart';
import 'package:gwangcle/domain/support.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/ui/detail/field_page.dart';
import 'package:gwangcle/ui/home/main_page.dart';
import 'package:gwangcle/ui/icon_paths.dart';
import 'package:gwangcle/ui/setup/controls.dart';
import 'package:gwangcle/ui/setup/setup_page.dart';
import 'package:gwangcle/ui/theme.dart';
import 'package:material_ui/material_ui.dart';

import '../tool/team_list.dart';
import 'helpers.dart';

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await loadFonts();
    catalog = await Catalog.load();
  });
  final today = DateTime(2026, 12, 30);

  Answers person({String gu = '북구', int age = 27, Set<String> extra = const {}}) =>
      Answers(age: age, noFamily: true, extra: extra, pick: {Q.sex: 'na', Q.live: 'yes', Q.gu: gu, Q.job: 'none', Q.now: 'rest'});
  List<Support> pick(Set<String> groups, {String gu = '북구', int age = 27, DateTime? day}) => [for (final x in Result(person(gu: gu, age: age, extra: groups), catalog, day ?? today).supports) if (x.field == 'extra') x];

  group('묶음 고르기', () {
    test('팀이 정한 아홉 묶음과 다문화 가족의 건수가 자료에 그대로 있다', () {
      int count(String g) => catalog.extra.where((s) => s['group'] == g).length;
      expect({for (final g in extraGroups.keys) g: count(g)}, {'marry': 10, 'school': 14, 'army': 7, 'caring': 3, 'disability': 13, 'fraud': 9, 'mind': 8, 'startup': 16, 'farm': 3, 'multi': 4});
      expect({...extraGroups.keys}, {...teamGroups.keys, ...appGroups.keys});
      expect({for (final MapEntry(:key, :value) in extraGroups.entries) key: value.name}, {...teamGroups, ...appGroups});
      expect(checkExtra(catalog.extra, groups: {...extraGroups.keys}, icons: {...iconPaths.keys}), isEmpty);
    });

    test('고르지 않으면 아무것도 더하지 않고, 고른 묶음만 더한다', () {
      expect(pick({}), isEmpty);
      final plain = Result(person(), catalog, today), more = Result(person(extra: {'marry'}), catalog, today);
      expect([for (final x in more.supports) if (x.field != 'extra') x.id], [for (final x in plain.supports) x.id]);
      expect({for (final x in pick({'marry'})) x.group}, {'결혼·신혼'});
      expect([for (final x in pick({'marry'})) x.id], unorderedEquals([for (var i = 163; i <= 172; i++) 'x$i'])); // 북구에 사는 27세는 10건 모두
      expect({for (final x in pick({'army', 'farm'})) x.group}, {'군 복무', '농어촌'});
      expect(plain.others, isNot(contains('extra'))); // 고르지 않았으면 "맞는 지원 없음"에도 나오지 않음
    });

    test('172번 임신 사전건강관리는 결혼을 고른 사람에게만 보인다', () {
      expect(pick({'marry'}).map((x) => x.id), contains('x172'));
      expect(pick({...extraGroups.keys}..remove('marry')).map((x) => x.id), isNot(contains('x172')));
    });

    test('대상인지 가리지 않고 모두 확인이 필요하다고 한다', () {
      for (final x in pick({...extraGroups.keys})) {
        expect((x.verdict, x.ask.isNotEmpty, x.note.isNotEmpty), (Verdict.check, true, true), reason: x.name);
        expect([...x.yes, ...x.ask, x.get].join(), isNot(contains('받을 수 있')), reason: x.name);
      }
    });

    test('이미 아는 것과 어긋나는 다른 구와 나이만 뺀다', () {
      List<String> ids(List<Support> l) => [for (final x in l) x.id];
      expect(ids(pick({'farm'})), ['x218', 'x219']); // 217번은 남구
      expect(ids(pick({'farm'}, gu: '남구')), ['x217', 'x218', 'x219']);
      expect(ids(pick({'caring'}, gu: '서구', age: 40)), ['x181']); // 13~34세와 9~39세는 빠짐
      expect(ids(pick({'caring'}, gu: '서구', age: 30)), ['x180', 'x181', 'x182']);
    });
  });

  group('가족 화면에서 고르는 묶음', () {
    Answers with_(List<String> family) {
      final a = person();
      for (final k in family) {
        a.toggleFamily(k, true);
      }
      return a;
    }

    test('예비 부부는 결혼·신혼과 같은 지원을 보고, 결혼했어요와 함께 고르지 않는다', () {
      final a = person(extra: {'marry', 'mind'});
      expect(extraChoices(a), contains('marry'));
      a.toggleFamily('wed', true);
      expect(a.noFamily, isFalse);
      expect(a.extra, {'mind'});
      expect(extraChoices(a), isNot(contains('marry'))); // 같은 것을 두 번 묻지 않음
      List<String> marry(Answers a) => [for (final x in Result(a, catalog, today).supports) if (x.group == '결혼·신혼') x.id];
      expect(marry(with_(['wed'])), marry(person(extra: {'marry'})));
      expect(marry(with_(['wed'])), hasLength(10));
      expect(tagsOf(with_(['wed'])), contains('예비 부부'));
    });

    test('다문화 가족은 공식 안내에서 확인한 네 건을 보고, 저장하거나 머리글에 적지 않는다', () {
      final a = with_(['multi']), r = Result(a, catalog, today);
      expect([for (final x in r.supports) if (x.field == 'extra') (x.short, x.open)], [('통번역 서비스', true), ('방문교육', true), ('자녀 언어발달 지원', true), ('자녀 교육활동비', false)]);
      for (final x in r.supports.where((x) => x.field == 'extra')) {
        expect((x.verdict, x.quote.isNotEmpty, Uri.parse(x.url).host), (Verdict.check, true, 'www.gov.kr'), reason: x.name);
      }
      expect(tagsOf(a).join(), isNot(contains('다문화')));
      expect(extraChoices(a), hasLength(9)); // 더 고르기에는 나오지 않음
      final saved = Answers.fromJson(jsonDecode(jsonEncode(a.toJson())));
      expect((jsonEncode(a.toJson()).contains('multi'), saved.family.length, saved.noFamily, firstMissing(saved)), (false, 0, true, null)); // 다시 켜도 처음부터 묻지 않음
      final both = Answers.fromJson(jsonDecode(jsonEncode(with_(['multi', 'wed']).toJson())));
      expect((both.family.join(), both.noFamily), ('wed', false));
    });

    testWidgets('가족 화면에 두 칸이 있고, 고르면 상황별 혜택에 나온다', (t) async {
      setScreen(t, const Size(390, 844));
      final (:state, opened: _) = appState(catalog, today: today);
      state.answers = person()..setNoFamily(false);
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SetupPage(SetupStep.family))));
      await t.pumpAndSettle();
      await tapOn(t, word('예비 부부예요'));
      await tapOn(t, word('다문화 가족이에요'));
      expect(state.answers.family, ['wed', 'multi']);
      await tapOn(t, word('다음'));
      if (word('함께 사는 가족을\n알려 주세요').evaluate().isNotEmpty) await tapOn(t, word('건너뛰기'));
      expect(find.byType(PickCard), findsNWidgets(8)); // 결혼했어요가 빠짐
      expect(word('결혼했어요'), findsNothing);
      await tapOn(t, word('건너뛰기'));
      expect(word('상황별 혜택'), findsWidgets);
    });
  });

  group('접수 상태', () {
    Support at(int id, DateTime day, String group) => pick({group}, day: day).firstWhere((x) => x.id == 'x$id');
    (bool, bool) state(int id, DateTime day, String group) => switch (at(id, day, group)) { final x => (x.open, x.soon) };

    test('접수 기간이 적힌 것은 날짜에 맞춰 열리고 닫힌다', () {
      expect(state(204, today, 'school'), (false, true)); // 남도학숙 1/4~1/18
      expect(state(204, DateTime(2027, 1, 4), 'school'), (true, false));
      expect(at(204, DateTime(2027, 1, 18), 'school').endsOn, DateTime(2027, 1, 18));
      expect(state(204, DateTime(2027, 1, 19), 'school'), (false, false));
      // 국가장학금은 1차와 2차 사이에 잠깐 닫힘
      expect([for (final d in [DateTime(2027, 1, 7), DateTime(2027, 1, 8), DateTime(2027, 2, 2), DateTime(2027, 3, 17)]) state(196, d, 'school')], [(true, false), (false, true), (true, false), (false, false)]);
      expect(state(192, today, 'disability'), (false, true)); // 이미 받는 사람의 연장 기한은 쓰지 않음
    });

    test('예정은 건수에 넣지 않고 묶음 안에서 보여주고, 끝난 것은 마감으로 간다', () {
      final r = Result(person(extra: {'startup'}), catalog, today);
      expect(r.now.where((x) => x.soon), isEmpty);
      expect([for (final x in r.inField('extra')) x.soon], containsAll([true, false]));
      expect([for (final x in r.inField('extra')) if (x.soon) x.mark], everyElement('예정'));
      expect(r.closed.where((x) => x.field == 'extra').map((x) => x.id), contains('x118'));
      expect(r.closed.where((x) => x.soon), isEmpty);
      expect([for (final x in r.loansOf('extra')) x.id], containsAll(['x115', 'x117'])); // 대출은 따로
    });

    test('다른 묶음 없이 창업만 골라 열린 것이 없어도 화면이 만들어진다', () {
      for (final day in [today, DateTime(2027, 2, 1), DateTime(2027, 6, 1)]) {
        for (final g in extraGroups.keys) {
          final r = Result(person(extra: {g}), catalog, day);
          expect(r.rank.fold<int>(0, (n, x) => n + x.percent), 100, reason: '$g $day');
          expect(r.plan(6).tiles, isNotEmpty);
        }
      }
    });
  });

  group('드러내지 않기', () {
    test('고른 값은 저장하지 않고, 내 계획에 담은 것만 남는다', () async {
      final store = MemoryStore();
      final s = appState(catalog, store: store, today: today).state..answers = person(extra: {'fraud', 'disability'})..apply();
      s.move(s.result!.find('x183'), Stage.picked);
      expect(store.text, isNot(anyOf(contains('fraud'), contains('disability'))));
      final again = appState(catalog, store: store, today: today).state;
      expect(again.answers.extra, isEmpty);
      expect([for (final x in again.result!.supports) if (x.field == 'extra') x.id], ['x183']);
      expect(again.active.single.$1.id, 'x183');
      expect(again.hidden, isEmpty);
    });

    test('알림에 이름을 적지 않는다', () {
      final a = person(extra: {'disability'});
      final messages = [for (var d = 0; d < 20; d++) messageOn(addDay(today, d), a, catalog, {'x183': Progress(Stage.picked, since: today)}, AlarmWhen.daily)];
      final text = messages.map((m) => '${m?.title} ${m?.body}').join();
      expect(text, isNot(contains('장애')));
      expect(text, contains('담아 둔 지원'));
    });

    test('AI에 보내는 내용에서 통째로 뺀다', () {
      final with_ = aiRequest(Result(person(extra: {...extraGroups.keys}), catalog, today)), without = aiRequest(Result(person(), catalog, today));
      Set<Object?> ids(Json request) => {for (final s in request['supports'] as List) s['id']};
      expect(ids(with_), ids(without));
      expect({...with_['fields'] as List}, {...without['fields'] as List});
      expect(jsonEncode(with_), isNot(contains('extra')));
    });
  });

  group('화면', () {
    testWidgets('가족 다음에 묻고, 비어 있으면 건너뛰기, 고르면 결과에 더한다', (t) async {
      setScreen(t, const Size(390, 844));
      final (:state, opened: _) = appState(catalog, today: today);
      state.answers = person();
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const SetupPage(SetupStep.extra))));
      await t.pumpAndSettle();
      expect(word('더 찾아볼\n혜택이 있어요?'), findsOneWidget);
      expect(word('모두 골라 주세요. 없으면 건너뛰어도 돼요.'), findsOneWidget);
      expect(find.byType(PickCard), findsNWidgets(9));
      // 보통 폰에서는 내리지 않아도 아홉 가지가 다 보임
      expect(word('농사를 지어요').hitTestable(), findsOneWidget);
      expect(word('건너뛰기'), findsOneWidget);
      await tapOn(t, word('결혼했어요'));
      expect(word('건너뛰기'), findsNothing);
      expect(state.answers.extra, {'marry'});
      await tapOn(t, word('다음'));
      expect(word('상황별 혜택'), findsWidgets);
      expect(word('직접 고른 상황이라서'), findsOneWidget);
    });

    testWidgets('메인화면 타일을 눌러 펼쳐도 글자가 읽을 수 있는 크기다', (t) async {
      setScreen(t, const Size(360, 740));
      final (:state, opened: _) = appState(catalog, today: today);
      final keys = [...extraGroups.keys];
      for (final (who, groups) in [
        for (final k in keys) (0, {k}),
        for (var i = 1; i < keys.length; i++) (i % 3, {keys[0], keys[i]}),
        for (var i = 0; i < 3; i++) ...[(i, {'marry', 'disability'}), (i, {...keys})],
      ]) {
        state
          ..answers = (examples[who].$2()..extra.addAll(groups))
          ..apply();
        await t.pumpWidget(AppScope(key: UniqueKey(), state: state, child: MaterialApp(theme: appTheme(), home: const MainPage())));
        await t.pumpAndSettle();
        await t.tap(tile('extra'));
        await t.pumpAndSettle();
        if (find.byType(FieldPage).evaluate().isNotEmpty) continue; // 작은 타일은 바로 이동
        for (final e in find.descendant(of: tile('extra'), matching: find.byType(RichText)).evaluate()) {
          final box = e.renderObject! as RenderBox, text = (e.widget as RichText).text as TextSpan;
          final scale = (box.localToGlobal(Offset(0, box.size.height)).dy - box.localToGlobal(Offset.zero).dy) / box.size.height;
          expect(scale * text.style!.fontSize!, greaterThan(10), reason: '$who $groups ${text.toPlainText()}');
        }
      }
    });

    testWidgets('묶음마다 나눠서 보여준다', (t) async {
      setScreen(t, const Size(390, 4000));
      final (:state, opened: _) = appState(catalog, today: today);
      state..answers = person(extra: {'marry', 'mind'})..apply();
      await t.pumpWidget(AppScope(state: state, child: MaterialApp(theme: appTheme(), home: const FieldPage('extra'))));
      await t.pumpAndSettle();
      expect(word('결혼·신혼 7건'), findsOneWidget); // 대출 2건과 마감 1건은 따로
      expect(word('건강·마음건강 8건'), findsOneWidget);
      expect(word('확인이 필요해요'), findsWidgets);
      expect(word('아직 열리지 않았어요'), findsWidgets);
    });
  });

  group('팀 표에서 가져오기', () {
    test('쉼표와 따옴표가 든 칸을 읽는다', () {
      expect(parseCsv('\uFEFFa,b\r\n"1,2","그는 ""네""라고\n했다"\r\n'), [['a', 'b'], ['1,2', '그는 "네"라고\n했다']]);
    });

    test('나이와 접수 기간을 옮긴다', () {
      expect(ageOf('19~39세'), (min: 19, max: 39, text: ''));
      expect(ageOf('대표 39세 이하'), (min: null, max: 39, text: ''));
      expect(ageOf('성년 세대주'), (min: null, max: null, text: '성년 세대주')); // 숫자로 가릴 수 없으면 글로
      expect(windowsOf('2027-01-04~04-30, 07-01~10-30. 광주아이키움에서 신청'), [['2027-01-04', '2027-04-30'], ['2027-07-01', '2027-10-30']]);
      expect(windowsOf('2026-12-28~2027-01-27 18시'), [['2026-12-28', '2027-01-27']]);
      expect(windowsOf('2027-05-31까지. 전화'), [[null, '2027-05-31']]);
      expect(windowsOf('상시'), isEmpty);
    });

    test('누가 어디까지 확인했는지 옮긴다', () {
      expect(readOf('12/30 조사: 본문 확인(직접). 시 보도자료'), 'all');
      expect(readOf('12/30 본문 확인(첨부 제외): 접수 기간'), 'all');
      expect(readOf('12/30 조사: 조사 도우미가 본문 확인(직접 열지 않음)'), isNull);
      expect(readOf('12/30 조사: 요약만 확인'), isNull);
      expect(readOf('12/30 조사: 금액은 본문 확인(직접), 조건은 민간 사이트 요약만 확인'), 'part');
      final read = {for (final s in catalog.extra) if (s['read'] != null) s['id']: s['read']};
      expect(read.keys.where((id) => id as int < 900), hasLength(16)); // 900번부터는 팀 표에 아직 없는 것
      expect([for (final e in read.entries) if (e.value == 'part') e.key], [115, 122, 175, 218]);
    });

    test('칸 이름이 바뀌면 알려준다', () => expect(() => convertTeamList('번호,지원\n1,가'), throwsFormatException));

    test('앱에 든 자료가 배포하는 파일과 같다', () {
      expect((jsonDecode(File('web/data/update.json').readAsStringSync()) as Json)['extra'], jsonDecode(File('assets/data/extra.json').readAsStringSync()));
    });
  });
}

DateTime addDay(DateTime d, int n) => DateTime(d.year, d.month, d.day + n);
