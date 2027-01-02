// 날짜가 지나면 끝난 지원이 저절로 빠지는지, 확정하는 말을 쓰지 않는지 봅니다.
import 'package:flutter_test/flutter_test.dart';
import 'package:gwangcle/domain/answers.dart';
import 'package:gwangcle/domain/catalog.dart';
import 'package:gwangcle/domain/phones.dart';
import 'package:gwangcle/domain/result.dart';
import 'package:gwangcle/domain/support.dart';
import 'package:gwangcle/domain/youth_rules.dart';
import 'package:gwangcle/state/brief.dart';

import 'helpers.dart';

void main() {
  late Catalog catalog;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    catalog = await Catalog.load();
  });

  (int, int, int) counts(int who, DateTime day) {
    final now = Result(examples[who].$2(), catalog, day).now;
    return (now.length, now.where((x) => x.verdict == Verdict.ok).length, now.where((x) => x.verdict == Verdict.check).length);
  }

  test('시연 날짜의 건수', () {
    for (final day in [DateTime(2026, 12, 29), DateTime(2026, 12, 30), DateTime(2026, 12, 31, 23, 59)]) {
      final wed = day.day < 31 ? 1 : 0; // 셋 다 북구라서 보이는 안심거래 상담소는 30일(수요일)이 올해 마지막
      expect(counts(0, day), (5 + wed, 1, 4 + wed));
      expect(counts(1, day), (14 + wed, 8 + wed, 6));
      expect(counts(2, day), (36 + wed, 13 + wed, 23));
    }
  });

  test('해가 바뀌면 12월 31일에 끝나는 지원은 모두 마감으로 옮긴다', () {
    for (final (who, _) in examples.indexed) {
      final before = Result(examples[who].$2(), catalog, DateTime(2026, 12, 31)), after = Result(examples[who].$2(), catalog, DateTime(2027, 1, 4));
      for (final x in before.ending) {
        expect(after.now.map((n) => n.id), isNot(contains(x.id)), reason: x.name);
        expect(after.closed.map((n) => n.id), contains(x.id), reason: x.name);
      }
      expect(after.ending, isEmpty);
    }
    expect(counts(0, DateTime(2027, 1, 4)), (4, 1, 3));
    expect(counts(1, DateTime(2027, 1, 4)).$1, 11);
    expect(counts(2, DateTime(2027, 1, 4)), (33, 12, 21));
  });

  test('끝나는 날과 남은 날', () {
    final r = Result(examples[1].$2(), catalog, DateTime(2026, 12, 29, 21));
    expect(r.endingTitle, '곧 끝나는 지원'); // 상담소는 30일, 나머지는 31일
    expect(r.daysLeft, 1);
    expect(Result(examples[1].$2(), catalog, DateTime(2026, 12, 31, 9)).endingTitle, '12월 31일에 끝나는 지원');
    expect(Result(examples[1].$2(), catalog, DateTime(2026, 12, 31, 9)).daysLeft, 0);
  });

  test('수요일에만 하는 상담은 마지막 수요일까지만 보여준다', () {
    Support? at(int year, int month, int day) => Result(examples[0].$2(), catalog, DateTime(year, month, day)).findOrNull('a3');
    final last = DateTime(2026, 12, 30);
    expect(last.weekday, DateTime.wednesday);
    for (final (day, open, says) in [(28, true, '12월 30일 14~17시가 마지막이에요'), (29, true, '내일 14~17시가 마지막이에요'), (30, true, '오늘 14~17시가 마지막이에요')]) {
      final x = at(2026, 12, day)!;
      expect((x.endsOn, x.open, x.endsText(DateTime(2026, 12, day))), (last, open, says));
    }
    expect(at(2026, 12, 31)!.open, isFalse); // 사업은 31일까지이지만 목요일
    // 마지막 날에도 상담이 끝나는 17시가 지나면 추천하지 않음
    bool openAt(int day, int hour) => Result(examples[0].$2(), catalog, DateTime(2026, 12, day, hour)).find('a3').open;
    expect([openAt(30, 9), openAt(30, 16), openAt(30, 17), openAt(30, 20)], [true, true, false, false]);
    expect(openAt(23, 20), isTrue); // 마지막이 아닌 수요일 저녁
    expect(Result(examples[0].$2(), catalog, DateTime(2026, 12, 30, 20)).ending.map((x) => x.id), isNot(contains('a3')));
    // 끝나는 날이 바로 그 요일이면 그날
    expect(lastDayOf({'end': '2026-12-30', 'weekday': 3}), last);
    expect(lastDayOf({'end': '2027-12-31', 'weekday': 3}), DateTime(2027, 12, 29));
    expect(lastDayOf({'end': '2026-12-31'}), DateTime(2026, 12, 31));
  });

  test('끝났다고 확인한 두 지원은 마감으로 옮긴다', () {
    final yujin = Result(examples[1].$2(), catalog, DateTime(2026, 12, 30)), jisu = Result(examples[0].$2(), catalog, DateTime(2026, 12, 30));
    for (final (r, id, text) in [(jisu, 'a11', '2026년은 3/19~11/30'), (yujin, 'b11', '2026년은 예산이 떨어져 마감')]) {
      final x = r.find(id);
      expect((x.open, x.when, x.icon), (false, text, 'closed'), reason: x.name);
      expect(r.now.map((n) => n.id), isNot(contains(id)));
      expect(r.closed.map((n) => n.id), contains(id));
      expect(x.ask.where((t) => t.contains('예산이 남았는지')), isEmpty);
    }
  });

  test('보증료 지원은 상시 접수이고, 40만 원은 2025년 3월 31일 가입자부터다', () {
    for (final day in [DateTime(2026, 12, 30), DateTime(2027, 1, 4)]) {
      final x = Result(examples[0].$2(), catalog, day).find('a6');
      expect((x.open, x.field, x.unclear, x.source, x.verdict), (true, 'home', false, '', Verdict.check));
      expect(x.get, contains('2025년 3월 30일까지 가입했으면 최대 30만 원'));
      expect(x.quote, contains("'25.3.30 이전 가입건은 최대 30만원"));
      expect(x.ask, contains('광주에 남은 예산이 있는지 확인하세요.'));
      // 공식 안내마다 날짜가 달라서(주택도시보증공사 2025년, 온통청년 광주 페이지 2026년) 접수처에 묻게 함
      expect(x.ask, contains('40만 원과 30만 원을 나누는 가입 기준일은 접수처에서 확인하세요.'));
    }
  });

  test('타일은 받을 수 있다고 확정하지 않는다', () {
    for (final (who, _) in examples.indexed) {
      final state = appState(catalog).state
        ..answers = examples[who].$2()
        ..apply();
      for (final x in state.result!.rank) {
        final b = briefOf(state, x.field);
        expect('${b.label} ${b.value} ${b.say}', isNot(contains('받을 수 있')), reason: x.field);
      }
    }
  });

  test('안내 글에서 전화번호를 찾는다', () {
    expect(phonesIn('전화 신청 062-251-4921'), [(null, '062-251-4921')]);
    expect(phonesIn('건강보험공단(1577-1000), 국민행복카드 카드사'), [(null, '1577-1000')]);
    expect(phonesIn('연중 · 주민센터 방문 · 보건복지상담센터 129', contactLast: true), [(null, '129')]);
    expect(phonesIn('시간당 기본 12,790원. 2026-12-31까지'), isEmpty);
  });
}
