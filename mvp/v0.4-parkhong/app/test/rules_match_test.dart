// 규칙이 조건 고르기 시안(박홍)과 같은 답을 내는지 대조합니다.
// fixtures/cases.json은 시안을 2026-12-29로 돌려 뽑은 것입니다.
// 더 많은 상황으로 보려면: flutter test --dart-define=CASES=/경로/cases.json test/rules_match_test.dart
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/support.dart';

const _cases = String.fromEnvironment('CASES', defaultValue: 'test/fixtures/cases.json');

Answers answersOf(Json j) {
  final kid = (j['kid'] as String?)?.split('-').map(int.parse).toList();
  return Answers(
    age: j['age'],
    parentAge: j['parentAge'],
    kidYear: kid?[0],
    kidMonth: kid?[1],
    family: (j['family'] as List).cast(),
    noFamily: j['none'],
    priority: (j['priority'] as List).cast(),
    pick: (j['pick'] as Map).cast(),
  );
}

Json supportJson(Support x, DateTime today) => {
      'id': x.id, 'f': x.field, 'name': x.name, 'short': x.short, 'icon': x.icon, 'v': x.verdict.name, 'yes': x.yes, 'ask': x.ask, //
      'get': x.get, 'when': x.when, 'quote': x.quote, 'url': x.url, 'src': x.source, 'amt': x.amount, 'tag': x.tag, 'pay': x.pay, 'fund': x.fund, //
      'g': x.group, 'who': x.who, 'near': x.elsewhere ? 1 : 0, 'open': x.open ? 1 : 0, 'end': x.endsSoon(today) ? 1 : 0, 'loan': x.loan.index, 'month': x.month,
    };

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('시안과 같은 지원, 이유, 추천 순서', () async {
    // 시안을 뽑은 뒤에 원문을 다시 확인해 고친 자료는, 고치기 전의 것(before_fix.json)으로 되돌려서 규칙만 대조합니다.
    final now = await Catalog.load();
    final before = {for (final s in (jsonDecode(File('test/fixtures/before_fix.json').readAsStringSync()) as List).cast<Json>()) s['id']: s};
    final catalog = Catalog(youth: [for (final s in now.youth) before[s['id']] ?? s], senior: now.senior, todos: now.todos, events: now.events, median: now.median);
    final cases = (jsonDecode(File(_cases).readAsStringSync()) as List).cast<Json>();
    final today = DateTime(2026, 12, 29);
    for (final (i, c) in cases.indexed) {
      final a = answersOf(c['answers']), r = Result(a, catalog, today);
      String where(String what) => '상황 $i $what ${jsonEncode(c['answers'])}';
      final items = (c['items'] as List).cast<Json>();
      expect([for (final x in r.supports) x.id], [for (final x in items) x['id']], reason: where('지원'));
      for (final (k, x) in items.indexed) {
        final got = supportJson(r.supports[k], today);
        for (final key in x.keys) {
          // 한글 주소(광주아이키움.kr)는 앱에서 열리는 주소로 바꿔 두었습니다.
          var want = key == 'url' ? (x[key] as String).replaceFirst('www.광주아이키움.kr', 'www.xn--hc0by27bu6atul3dc6t.kr') : x[key];
          // 모시는 부모님이 다른 곳에 산다고 골랐으면, 시안과 달리 "부모와 따로 사나요?"를 다시 묻지 않습니다.
          if (a.has('parent') && a[Q.parentSame] == 'no' && const {'a5', 'a30'}.contains(x['id'])) {
            if (key == 'yes') want = [...want, '부모님과 따로 삽니다.'];
            if (key == 'ask') want = [for (final t in want) if (t == '부모와 따로 살고, 주 28시간 이상 일하나요?') '주 28시간 이상 일하나요?' else if (t != '부모와 따로 살고 있나요?') t];
          }
          // 이미 끝난 지원은 "곧 끝나는 지원"에 넣지 않습니다.
          if (key == 'end' && x['open'] == 0) continue;
          expect(got[key], want, reason: where('${x['id']} $key'));
        }
      }
      expect(tagsOf(a), c['tags'], reason: where('소개'));
      expect([for (final x in r.rank) [x.field, x.percent, x.why, x.bySituation]], c['rank'], reason: where('비율'));
      expect([for (final x in r.recommended) x.field], c['rec'], reason: where('추천'));
      expect(r.others, c['others'], reason: where('다른 분야'));
      (c['fields'] as Json).forEach((f, ids) => expect([for (final x in r.inField(f)) x.id], ids, reason: where(f)));
      // 타일의 자리는 대조하지 않습니다. 리스트와 마이페이지 타일을 없애면서 시안과 다르게 놓입니다.
      for (final cols in const [4, 6]) {
        final cells = <(int, int)>{}, plan = r.plan(cols);
        for (final t in plan.tiles) {
          final (x, y, w, h) = t.cell;
          for (var i = x; i < x + w; i++) {
            for (var j = y; j < y + h; j++) {
              expect(cells.add((i, j)), isTrue, reason: where('타일 $cols칸 ${t.key} 겹침'));
            }
          }
        }
        expect(cells.length, cols * plan.rows, reason: where('타일 $cols칸 빈틈')); // 겹치지도 비지도 않음
        expect(cells.every((c) => c.$1 >= 1 && c.$1 <= cols && c.$2 >= 1), isTrue);
        expect((plan.tiles.first.cell.$1, plan.tiles.first.cell.$2, plan.tiles.first.key), (1, 1, c['rank'][0][0]), reason: where('첫 타일'));
      }
    }
    // ignore: avoid_print
    print('${cases.length}가지 상황이 시안과 같음');
  }, timeout: const Timeout(Duration(minutes: 3)));
}
