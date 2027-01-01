// 진행 단계, 물어볼 날, 오늘의 추천, 하루 메시지, 저장. 모두 AI 없이 날짜로 정합니다.
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/daily.dart';
import 'package:gwangcle/domain/progress.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/support.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:gwangcle/state/brief.dart';

import 'helpers.dart';

Support made({DateTime? endsOn, List<DateTime> opens = const [], List<String> ask = const []}) =>
    Support(id: 'a1', field: 'money', name: '가상 지원', short: '가상', icon: 'coin', verdict: Verdict.ok, get: '', when: '', url: '', endsOn: endsOn, opens: opens, ask: ask);

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    catalog = await Catalog.load();
  });
  Result resultOf(int who, DateTime day) => Result(examples[who].$2(), catalog, day);

  group('물어볼 날', () {
    final jan8 = DateTime(2027, 1, 8);
    List<(int, CheckKind)> days(Support x, Progress p) => [for (final c in checksOf(x, p)) (daysBetweenJan(c.on), c.kind)];

    test('신청하다 깜빡했을 때: 3일 뒤, 마감 3일 전과 하루 전과 당일, 마감 다음 날', () {
      final x = made(endsOn: DateTime(2027, 1, 18)), p = Progress(Stage.applying, since: jan8);
      expect(days(x, p), [
        (11, CheckKind.finish),
        (15, CheckKind.finish),
        (15, CheckKind.endsSoon),
        (17, CheckKind.endsSoon),
        (18, CheckKind.endsSoon),
        (19, CheckKind.missed),
      ]);
      String? ask(int day, [Progress? q]) {
        final kind = questionOf(x, q ?? p, DateTime(2027, 1, day));
        return kind == null ? null : questionText(kind, x, q ?? p, DateTime(2027, 1, day));
      }

      expect(ask(10), isNull);
      expect(ask(11), '신청하던 지원이에요. 끝내셨나요?');
      expect(ask(15), '3일 남았어요. 이어서 해 볼까요?');
      expect(ask(17), '내일 끝나요. 이어서 해 볼까요?');
      expect(ask(18), '오늘 끝나요. 신청하셨나요?');
      expect(ask(25), '1월 18일에 끝났어요. 신청하셨나요?'); // 답할 때까지 남아 있음
      // "아직이에요"라고 답하면 다음 날짜까지 묻지 않음
      final answered = p.copyWith(seen: DateTime(2027, 1, 11));
      expect(ask(12, answered), isNull);
      expect(ask(15, answered), isNotNull);
    });

    test('마감이 지난 지원을 다시 담으면 지난번 마감일은 쓰지 않는다', () {
      final x = made(endsOn: DateTime(2027, 1, 5)), p = Progress(Stage.applying, since: jan8);
      expect(dueOf(x, p), isNull);
      expect(nextText(x, p, DateTime(2027, 1, 12)), '신청 끝내기');
      expect([for (final c in checksOf(x, p)) (c.on.day, c.kind)], [(11, CheckKind.finish), (15, CheckKind.finish)]);
    });

    test('마감일이 없으면 3일 뒤와 7일 뒤에만 묻는다', () {
      expect(days(made(), Progress(Stage.applying, since: jan8)), [(11, CheckKind.finish), (15, CheckKind.finish)]);
      expect(days(made(), Progress(Stage.picked, since: jan8)), [(11, CheckKind.start), (15, CheckKind.start)]);
    });

    test('결과 발표일과 서류 기한', () {
      expect(days(made(), Progress(Stage.waiting, since: jan8, on: DateTime(2027, 1, 20))), [(20, CheckKind.result), (23, CheckKind.result)]);
      expect(days(made(), Progress(Stage.waiting, since: jan8)), [(22, CheckKind.result), (38, CheckKind.result)]); // 모르면 2주 뒤와 30일 뒤
      expect(days(made(), Progress(Stage.selected, since: jan8, on: DateTime(2027, 1, 20))), [(17, CheckKind.contract), (19, CheckKind.contract), (20, CheckKind.contract), (21, CheckKind.contract)]);
      // 기한을 바로 며칠 뒤로 넣으면 이미 지난 날은 묻지 않음
      expect(days(made(), Progress(Stage.selected, since: jan8, on: DateTime(2027, 1, 9))), [(9, CheckKind.contract), (10, CheckKind.contract)]);
    });

    test('놓쳤거나 떨어진 지원은 다음에 열릴 때쯤 알려준다', () {
      final x = made(opens: [DateTime(2026, 1, 26), DateTime(2026, 6, 29)]);
      expect(nextOpening(x, DateTime(2027, 1, 8)), (expected: DateTime(2027, 1, 26), last: DateTime(2026, 1, 26)));
      expect(nextOpening(x, DateTime(2027, 2, 1))!.expected, DateTime(2027, 6, 29));
      expect(nextOpening(x, DateTime(2026, 12, 30))!.expected, DateTime(2027, 1, 26));
      final p = Progress(Stage.later, since: jan8);
      expect(days(x, p), [(19, CheckKind.reopen), (26, CheckKind.reopen)]);
      expect(questionText(CheckKind.reopen, x, p, DateTime(2027, 1, 19)), '2026년에는 1월 26일에 열렸어요. 새 공고가 나왔는지 확인해 보세요.');
      expect(checksOf(made(), p), isEmpty); // 지난 날짜를 모르면 짐작하지 않음
    });

    test('받은 지원은 묻지 않는다', () => expect(checksOf(made(endsOn: DateTime(2027, 1, 18)), Progress(Stage.done, since: jan8)), isEmpty));
  });

  group('자료의 지난 신청일', () {
    test('공고 글에 적힌 날짜와 같다', () {
      var count = 0;
      for (final s in [...catalog.youth, ...catalog.senior]) {
        for (final d in strings(s['opens']).map(DateTime.parse)) {
          count++;
          final when = s['when'] as String;
          expect(['${d.month}/${d.day}', '${d.month}월 ${d.day}일', d.toIso8601String().substring(0, 10)].any(when.contains), isTrue, reason: '${s['name']} $d: $when');
        }
      }
      expect(count, 17);
    });
  });

  group('오늘의 추천', () {
    test('곧 끝나는 것 → 곧 열리는 것 → 맞아 보이는 것', () {
      expect(dailyPick(resultOf(0, DateTime(2026, 12, 30)))!.kind, DailyKind.ending);
      final jan4 = dailyPick(resultOf(0, DateTime(2027, 1, 4)))!;
      expect((jan4.kind, jan4.item.name), (DailyKind.opening, '청년13(일+삶)통장'));
      expect(jan4.reason, startsWith('2026년에는 1월 8일에 열렸어요.'));
      expect(dailyPick(resultOf(0, DateTime(2027, 1, 7)))!.kind, DailyKind.opening);
      expect(dailyPick(resultOf(0, DateTime(2027, 1, 8)))!.kind, DailyKind.maybeOpen); // 그날부터는 "곧"이라고 하지 않음
      expect(dailyPick(resultOf(1, DateTime(2027, 1, 4)))!.kind, DailyKind.fit);
    });

    test('마지막 이틀에는 가장 앞의 것을, 맞아 보이는 것은 날마다 바꿔 보여준다', () {
      final last = [for (final d in [30, 31]) dailyPick(resultOf(0, DateTime(2026, 12, d)))!];
      expect([for (final p in last) (p.item.id, p.kind)], [('a3', DailyKind.ending), ('a10', DailyKind.ending)]); // 상담소는 30일이 마지막
      expect(last.first.reason, startsWith('오늘 14~17시가 마지막이에요.'));
      expect(last.last.reason, startsWith('오늘 끝나요.'));
      final week = [for (var d = 4; d < 11; d++) dailyPick(resultOf(1, DateTime(2027, 1, d)))!.item];
      expect({for (final x in week) x.id}.length, 6); // 유진에게 맞아 보이는 것이 모두 한 번씩
      expect(week.map((x) => x.verdict), everyElement(Verdict.ok));
    });

    test('이번 주에 새로 넣은 자료를 먼저 보여준다', () {
      final job = catalog.youth.firstWhere((s) => s['id'] == 20);
      final fresh = Catalog(youth: [for (final s in catalog.youth) s == job ? {...s, 'added': '2027-01-04'} : s], senior: catalog.senior, todos: catalog.todos, events: catalog.events);
      DailyPick pick(int day) => dailyPick(Result(examples[1].$2(), fresh, DateTime(2027, 1, day)))!;
      expect((pick(4).kind, pick(4).item.id), (DailyKind.fresh, 'a20'));
      expect(pick(3).kind, isNot(DailyKind.fresh));
      expect(pick(11).kind, isNot(DailyKind.fresh)); // 일주일이 지나면 새 것이 아님
    });

    test('이미 담았거나 받은 것은 추천하지 않는다', () {
      final r = resultOf(2, DateTime(2027, 1, 4)), first = dailyPick(r)!.item.id;
      expect(dailyPick(r, skip: {first})!.item.id, isNot(first));
      expect(dailyPick(r, skip: {for (final x in r.supports) x.id}), isNull);
    });
  });

  group('하루 메시지', () {
    DayMessage? on(int who, DateTime day, [Map<String, Progress> progress = const {}, AlarmWhen when = AlarmWhen.daily]) => messageOn(day, examples[who].$2(), catalog, progress, when);

    test('물어볼 날이면 그것을, 아니면 다음 할 일을 보낸다', () {
      final p = {'a20': Progress(Stage.applying, since: DateTime(2027, 1, 8))};
      expect(on(0, DateTime(2027, 1, 11), p)!.body, '내일배움카드: 신청하던 지원이에요. 끝내셨나요?');
      // 챙길 것이 없는 날에는 다음 할 일과 오늘의 추천을 번갈아
      final quiet = [on(0, DateTime(2027, 1, 12), p)!, on(0, DateTime(2027, 1, 13), p)!];
      expect(quiet.map((m) => m.body), contains('다음 할 일: 내일배움카드 신청 끝내기'));
      expect(quiet.map((m) => m.title), contains('오늘의 추천이 있어요'));
      expect(on(0, DateTime(2027, 1, 12), p, AlarmWhen.needed), isNull);
    });

    test('지킬 날이 지나면 어떻게 됐는지 묻고, 지난 날짜까지 하라고 하지 않는다', () {
      final p = {
        'a3': Progress(Stage.picked, since: DateTime(2026, 12, 29)), // 12월 30일이 마지막
        'a20': Progress(Stage.selected, since: DateTime(2026, 12, 30), on: DateTime(2027, 1, 8)),
      };
      expect(on(0, DateTime(2027, 1, 9), p)!.body, '내일배움카드: 1월 8일이 기한이었어요. 약정이나 서류를 내셨나요?');
      final after = [for (var d = 10; d < 24; d++) on(0, DateTime(2027, 1, d), p)!.body];
      expect(after.where((b) => b.contains('물어보기') || b.contains('까지')), isEmpty);
      expect(after, containsAll(['다음 할 일: 전월세 계약 상담 신청했는지 알려주기', '다음 할 일: 내일배움카드 서류를 냈는지 알려주기']));
    });

    test('아무것도 하지 않아도 같은 메시지가 이틀 이어서 가지 않는다', () {
      final since = DateTime(2026, 12, 30);
      final cases = [
        for (var who = 0; who < 3; who++) ...[
          (who, <String, Progress>{}),
          (who, {'a20': Progress(Stage.applying, since: since)}),
          (who, {'a20': Progress(Stage.waiting, since: since)}),
        ],
      ];
      for (final (who, p) in cases) {
        final bodies = [for (var i = 1; i < 30; i++) on(who, DateTime(2026, 12, 31 + i), p)?.body];
        for (var i = 1; i < bodies.length; i++) {
          expect(bodies[i] == bodies[i - 1] && !(bodies[i] ?? '').contains('열렸어요'), isFalse, reason: '인물 $who, $p, ${bodies[i]}');
        }
      }
    });

    test('진행 중인 것이 없으면 오늘의 추천을 보낸다', () {
      expect(on(0, DateTime(2027, 1, 5))!.title, '곧 열릴 지원이 있어요'); // 1월 8일 3일 전
      expect(on(0, DateTime(2027, 1, 6))!.title, '오늘의 추천이 있어요'); // 같은 알림을 이어서 보내지 않음
      expect(on(0, DateTime(2027, 1, 6), const {}, AlarmWhen.needed), isNull);
      expect(on(1, DateTime(2027, 1, 4), const {}, AlarmWhen.needed), isNull);
    });

    test('건강과 가족에 관한 지원은 잠금 화면에 이름이 나오지 않는다', () {
      for (var who = 0; who < 3; who++) {
        for (var i = 0; i < 40; i++) {
          final day = DateTime(2026, 12, 29 + i), r = resultOf(who, day);
          final hidden = [for (final x in r.supports) if (const {'senior', 'family'}.contains(x.field)) x];
          final all = {for (final x in hidden.take(9)) x.id: Progress(Stage.picked, since: DateTime(2026, 12, 28))};
          for (final m in [on(who, day), on(who, day, all)]) {
            for (final x in hidden) {
              expect('${m?.title} ${m?.body}', isNot(contains(x.short)), reason: '$day');
            }
          }
        }
      }
    });
  });

  group('저장', () {
    test('앱을 껐다 켜도 조건, 단계, 설정이 남아 있다', () {
      final store = MemoryStore();
      final a = appState(catalog, store: store).state
        ..answers = examples[1].$2()
        ..apply();
      final x = a.result!.find('b9');
      a
        ..move(x, Stage.waiting, on: DateTime(2027, 1, 20))
        ..setListView(true)
        ..showField('move', true)
        ..setAlarm(hour: 20, minute: 30, when: AlarmWhen.needed);

      final b = appState(catalog, store: store, today: DateTime(2027, 1, 20)).state;
      expect(b.answers.toJson(), a.answers.toJson());
      expect((b.progressOf(x)!.stage, b.progressOf(x)!.on, b.listView, b.fieldChoice['move']), (Stage.waiting, DateTime(2027, 1, 20), true, true));
      expect((b.alarm.hour, b.alarm.minute, b.alarm.when), (20, 30, AlarmWhen.needed));
      // 12월 31일에 접수가 끝났어도 기다리는 결과는 계속 보임
      expect(b.active.single.$1.id, 'b9');
      expect(b.questions.length, 1);
      expect(briefOf(b, 'plan').value, contains('결과를 확인해 보세요'));
    });

    test('예전 버전이 저장한 내용도 그대로 읽는다', () {
      final store = MemoryStore();
      final old = appState(catalog, store: store).state
        ..answers = examples[1].$2()
        ..apply();
      old.move(old.result!.find('b6'), Stage.applying);
      store.text = jsonEncode((store.read()!..remove('names'))); // 이름을 적어 두기 전의 모양
      final now = appState(catalog, store: store).state;
      expect(now.active.single.$1.id, 'b6');
      store.text = jsonEncode((store.read()!..remove('names')));
      final march = appState(catalog, today: DateTime(2027, 3, 10), store: store).state; // 이미 목록에서 빠진 뒤에 여는 경우
      expect(march.active, isEmpty);
      expect((march.hidden.single.id, march.hidden.single.name), ('b6', '이름을 알 수 없는 지원'));
    });

    test('큰 타일은 끝나는 날을 또렷하게 말한다', () {
      String value(int day, [String id = 'a10']) {
        final s = appState(catalog, today: DateTime(2026, 12, day)).state
          ..answers = examples[0].$2()
          ..apply();
        s.restore(s.result!.find(id), Progress(Stage.applying, since: DateTime(2026, 12, 27)));
        return briefOf(s, 'plan').value;
      }

      expect([value(28), value(30), value(31)], ['재무 상담 3일 남았어요', '재무 상담 내일 끝나요', '재무 상담 오늘 끝나요']);
      expect([value(29, 'a3'), value(30, 'a3')], ['전월세 계약 상담 내일 14~17시가 마지막이에요', '전월세 계약 상담 오늘 14~17시가 마지막이에요']);
    });

    test('읽을 수 없는 내용이면 처음부터 시작한다', () {
      for (final text in ['{}', '{"answers":{"pick":{}}}', '{"answers":3}']) {
        final s = appState(catalog, store: MemoryStore()..text = text).state;
        expect(s.result, isNull);
        expect(s.answers.age, isNull);
      }
    });

    test('알림은 켰을 때만 2주 치를 맡기고, 단계가 바뀌면 다시 맡긴다', () async {
      final phone = FakeAlarms();
      final s = appState(catalog, alarms: phone).state
        ..answers = examples[0].$2()
        ..apply();
      await pumpEventQueue();
      expect(phone.messages, isEmpty);
      await s.setAlarm(on: true);
      await pumpEventQueue();
      expect(phone.messages.length, 14);
      s.move(s.result!.find('a20'), Stage.applying);
      await pumpEventQueue();
      expect(phone.messages[3].body, '내일배움카드: 신청하던 지원이에요. 끝내셨나요?');
      await s.setAlarm(on: false);
      await pumpEventQueue();
      expect(phone.messages, isEmpty);
    });

    test('날이 바뀌면 오늘 날짜로 다시 계산한다', () {
      var day = DateTime(2026, 12, 31, 23);
      final s = AppState(catalog, clock: () => day)
        ..answers = examples[0].$2()
        ..apply();
      final before = s.result;
      s.refreshDay();
      expect(s.result, same(before));
      day = DateTime(2027, 1, 1, 0, 5);
      s.refreshDay();
      expect(s.result!.today, DateTime(2027, 1, 1));
      expect(s.result!.ending, isEmpty);
    });
  });
}

/// 1월 며칠인지. 2월이면 이어서 셉니다. (2월 7일 → 38)
int daysBetweenJan(DateTime d) => d.difference(DateTime(2026, 12, 31)).inDays;
