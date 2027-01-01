// 추천 점검: 규칙 점검, AI 답 검사, 보내는 내용.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/review.dart';
import 'package:gwangcle/state/ai_client.dart';
import 'package:gwangcle/state/app_state.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'helpers.dart';

void main() {
  late Catalog catalog;
  late Result jisu, yujin, hyunwoo;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    catalog = await Catalog.load();
    [jisu, yujin, hyunwoo] = [for (final (_, make) in examples) Result(make(), catalog, demoDay)];
  });

  group('규칙 점검', () {
    test('먼저 볼 세 건은 지금 신청할 수 있는 지원에서 고르고, 한 분야로만 채우지 않는다', () {
      for (final r in [jisu, yujin, hyunwoo]) {
        final first = [for (final p in reviewByRules(r).first) p.item];
        expect(first.length, 3);
        expect(r.now, containsAll(first));
        expect({for (final x in first) x.field}.length, greaterThan(1));
      }
    });

    test('곧 끝나는 지원은 끝나는 날을 이유에 적는다', () {
      final first = reviewByRules(jisu).first.first;
      expect(first.item.name, '전월세 안심거래 상담소');
      expect(first.reason, startsWith('내일 14~17시가 마지막이에요.')); // 매주 수요일에만 하는 상담
    });

    test('함께 받을 수 없는 지원, 곧 끝나는 지원, 대출을 알려준다', () {
      final c = reviewByRules(hyunwoo).cautions;
      expect(c.map((x) => x.kind), [CautionKind.together, CautionKind.ending, CautionKind.loan]);
      expect(c.first.text, '국민취업지원제도와 광주청년 구직활동수당은 함께 받을 수 없어요. 지금은 광주청년 구직활동수당 접수가 끝났어요.');
      expect(reviewByRules(yujin).cautions.map((x) => x.kind), isNot(contains(CautionKind.together)));
    });

    test('어떤 조건이든 받을 수 있다고 확정하는 말을 쓰지 않는다', () {
      for (final r in [jisu, yujin, hyunwoo]) {
        final v = reviewByRules(r);
        expect([...v.first.map((p) => p.reason), ...v.cautions.map((c) => c.text)].join(), isNot(contains('받을 수 있')));
      }
    });
  });

  group('AI 답 검사', () {
    Object ok() => {
          'first': [
            {'id': jisu.now.first.id, 'reason': '이사 전에 계약부터 살펴보면 좋아요.'},
          ],
        };
    Object change(Map<String, Object?> by) => {
          'first': [
            {...((ok() as Map)['first'] as List).first as Map, ...by},
          ],
        };

    test('맞는 답은 순서와 이유만 바꾸고, 조심할 것은 규칙 그대로 둔다', () {
      final v = reviewByAi(jisu, ok())!;
      expect(v.byAi, isTrue);
      expect(v.first.single.item, same(jisu.now.first));
      expect(v.cautions.map((c) => c.text), reviewByRules(jisu).cautions.map((c) => c.text));
    });

    test('어긋난 답은 통째로 쓰지 않는다', () {
      final closed = jisu.closed.first.id, one = (ok() as Map)['first'][0];
      final bad = <String, Object?>{
        '답이 없음': null,
        '모양이 다름': {'items': []},
        '빈 목록': {'first': []},
        '네 건': {'first': [for (final x in jisu.now.take(4)) {'id': x.id, 'reason': '먼저 볼 만해요.'}]},
        '같은 지원을 두 번': {'first': [one, one]},
        '없는 지원': change({'id': 'a999'}),
        '접수가 끝난 지원': change({'id': closed}),
        '이유가 없음': change({'reason': ' '}),
        '너무 긴 이유': change({'reason': '좋아요 ' * 30}),
        '확정하는 말': change({'reason': '바로 받을 수 있어요.'}),
        '자료에 없는 금액': change({'reason': '최대 987만 원이라 먼저 보면 좋아요.'}),
        '링크': change({'reason': 'https://example.com 에서 보세요.'}),
      };
      bad.forEach((name, answer) => expect(reviewByAi(jisu, answer), isNull, reason: name));
    });

    // 2026-12-30에 배포한 AI에 물었을 때 실제로 나온 틀린 이유들이다. 서버의 검사와 같다.
    test('끝나는 날과 조건을 틀리게 말한 답은 쓰지 않는다', () {
      final [jisu, yujin, hyunwoo] = [for (final (_, make) in examples) Result(make(), catalog, DateTime(2026, 12, 30))];
      bool used(Result r, String id, String reason) => reviewByAi(r, {'first': [{'id': id, 'reason': reason}]}) != null;
      expect(used(hyunwoo, 'c17', '끝나는 날이 가까우니 미리 확인해 보세요.'), isFalse); // 독감 접종은 4월까지
      expect(used(jisu, 'a10', '돈 관리를 돕는 곳이고 조건이 맞아 보여요'), isFalse);
      expect(used(jisu, 'a10', '오늘 끝나는 상담이라 먼저 살펴보세요.'), isFalse); // 내일 끝난다
      expect(used(jisu, 'a3', '내일까지 상담해요.'), isFalse); // 오늘 끝난다
      expect(used(jisu, 'a20', '조건이 맞아요.'), isFalse);
      expect(used(yujin, 'b1', '1세는 월 십만 원을 보태 줘서 아이 키울 때 좋아요'), isFalse); // 사실은 50만 원
      expect(used(yujin, 'b9', '사 십만 원 바우처를 내어 주는데 내일 끝나요'), isFalse); // 사실은 25만 원
      expect(used(jisu, 'a20', '일자리 분야에서 도움이 돼요.'), isFalse);
      expect(used(yujin, 'b9', '경영안정 바우처를 내일 끝나요'), isFalse);
      expect(used(jisu, 'a20', '직업훈련비를 보태 줘서 급하지 않아요'), isFalse);
      expect(used(jisu, 'a20', '직업훈련비를 보태 주니 전화로 물어보세요.'), isFalse);
      expect(used(jisu, 'a3', '전세사기 예방 상담을 해 주는데 오늘 끝나요. 전화로 예약해 보세요.'), isTrue);
      expect(used(jisu, 'a3', '계약 전에 전문가에게 물어볼 수 있는데 오늘 끝나요.'), isTrue);
      expect(used(jisu, 'a10', '돈 걱정을 상담하는 곳인데 내일 끝나요.'), isTrue);
      expect(used(jisu, 'a20', '내일배움카드는 조건이 맞아 보여 먼저 살펴보면 좋아요.'), isTrue);
    });

    test('자료에 있는 날짜는 써도 된다', () {
      final x = jisu.ending.first;
      expect(reviewByAi(jisu, {'first': [{'id': x.id, 'reason': '12월 30일에 끝나서 먼저 보면 좋아요.'}]}), isNotNull);
      expect(reviewByAi(jisu, {'first': [{'id': x.id, 'reason': '12월 24일에 끝나서 먼저 보면 좋아요.'}]}), isNull);
    });
  });

  group('AI에 보내는 내용', () {
    test('정확한 나이, 성별, 부모님과 아이의 나이, 누구를 위한 것인지는 넣지 않는다', () {
      for (final r in [yujin, hyunwoo]) {
        final q = aiRequest(r);
        expect(q.keys, unorderedEquals(['ageBand', 'gu', 'today', 'fields', 'supports']));
        expect(q['ageBand'], '30대');
        for (final s in q['supports'] as List) {
          expect((s as Map).keys, everyElement(isIn(['id', 'field', 'name', 'get', 'when', 'verdict', 'askCount', 'endsOn'])));
        }
        expect(utf8.encode(jsonEncode(q)).length, lessThan(12000));
        expect(jsonEncode(q), isNot(matches('어머니|아버지|72세|35세|39세|2026-03')));
      }
    });

    // 서버의 예시가 앱이 실제로 보내는 것과 같은지. 다르면: flutter test --dart-define=UPDATE=true test/review_test.dart
    test('서버의 예시 요청과 같다', () {
      for (final (i, name) in const ['jisu', 'yujin', 'hyunwoo'].indexed) {
        final file = File('server/examples/$name.json');
        final request = aiRequest(Result(examples[i].$2(), catalog, DateTime(2026, 12, 30)));
        if (const bool.fromEnvironment('UPDATE')) file.writeAsStringSync('${const JsonEncoder.withIndent(' ').convert(request)}\n');
        expect(jsonDecode(file.readAsStringSync()), jsonDecode(jsonEncode(request)), reason: name);
      }
    });

    test('주소가 없거나 안전하지 않으면 AI를 쓰지 않는다', () {
      expect(askAiAt(''), isNull);
      expect(askAiAt('http://example.com/api'), isNull);
      expect(askAiAt('https://example.com/api'), isNotNull);
      expect(askAiAt('http://localhost:3000/api'), isNotNull);
      // 앱과 서버를 한곳에 올렸을 때
      expect(askAiAt('/api/review', here: Uri.parse('https://gwangju-app-3.vercel.app/?demo')), isNotNull);
      expect(askAiAt('/api/review', here: Uri.parse('file:///home/x/')), isNull);
    });

    test('서버의 답을 읽고, 오류면 null을 돌려준다', () async {
      http.Request? sent;
      final good = askAiAt('https://example.com/api/review', client: MockClient((q) async {
        sent = q;
        return http.Response.bytes(utf8.encode('{"first":[{"id":"a1","reason":"좋아요"}]}'), 200);
      }))!;
      expect(await good(aiRequest(jisu)), {'first': [{'id': 'a1', 'reason': '좋아요'}]});
      expect(sent!.method, 'POST');
      expect(jsonDecode(sent!.body)['gu'], '북구');
      expect(await askAiAt('https://example.com/api', client: MockClient((_) async => http.Response('{}', 500)))!(const {}), isNull);
    });
  });

  group('AI가 답하지 않을 때', () {
    AppState stateWith(AskAi ask) => appState(catalog, askAi: ask).state
      ..answers = examples[0].$2()
      ..apply();

    test('연결 실패나 틀린 답이면 규칙 점검을 그대로 쓴다', () async {
      for (final ask in <AskAi>[(_) => throw http.ClientException('끊김'), (_) async => null, (_) async => {'first': 'x'}, (_) async => throw const FormatException()]) {
        final s = stateWith(ask), before = s.review;
        expect(await s.reviewWithAi(), isFalse);
        expect(s.review, same(before));
      }
    });

    test('기다리는 동안 조건을 바꾸면 옛 답은 버린다', () async {
      final wait = Completer<Object?>();
      final s = stateWith((_) => wait.future), id = s.result!.now.first.id;
      final done = s.reviewWithAi();
      s.apply();
      wait.complete({'first': [{'id': id, 'reason': '먼저 볼 만해요.'}]});
      expect(await done, isFalse);
      expect(s.review!.byAi, isFalse);
    });
  });

  group('내 계획', () {
    test('먼저 끝나는 것부터, 조건이 바뀌어 맞지 않게 된 지원은 뺀다', () {
      final s = appState(catalog).state
        ..answers = examples[1].$2()
        ..apply();
      final job = s.result!.inField('job').first.id;
      s.setPicked(['b1', job, 'b9']);
      expect(s.active.first.$1.id, 'b9'); // 12월 31일에 끝남
      s
        ..answers = (s.answers.copy()..toggleFamily('kid', false))
        ..apply();
      expect(s.active.map((e) => e.$1.id), isNot(contains('b1')));
      expect(s.active.map((e) => e.$1.id), contains('b9'));
      expect(s.hidden.single.id, 'b1'); // 사라진 것이 있다고 알려줌
    });

    test('끝나는 날이 같으면 담은 차례대로', () {
      final s = appState(catalog).state
        ..answers = examples[2].$2()
        ..apply();
      final ids = [for (final p in s.review!.first) p.item.id];
      s.setPicked(ids);
      expect(s.active.map((e) => e.$1.id), ids);
    });

    test('타일이 맨 앞에 가장 크게 놓인다', () {
      for (final r in [jisu, yujin, hyunwoo]) {
        for (final cols in [4, 6]) {
          final tiles = r.plan(cols, top: 'plan', picked: [r.now.first]).tiles;
          int area(int i) => tiles[i].cell.$3 * tiles[i].cell.$4;
          expect(tiles.first.key, 'plan');
          expect([for (var i = 1; i < tiles.length; i++) area(i)], everyElement(lessThanOrEqualTo(area(0))));
        }
      }
    });
  });
}
